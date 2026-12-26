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

const GitDropdownUI = require("../gitDropdown");
const OfflineCommitManager = require("../../planet/js/OfflineCommitManager");
const ServerInterface = require("../../planet/js/ServerInterface");

describe("GitDropdownUI - Complete Git Features Test Suite", () => {
    let gitDropdown;
    let mockActivity;
    let mockBtn;
    let mockItemCreate;
    let mockItemCommit;
    let mockItemHistory;
    let mockTooltipEl;
    let mockTooltipSpan;
    let iframeMessages;
    let mockIframe;

    const useSaveQueue = (projectId = "p1", overrides = {}) => {
        const manager = {
            server: {
                readEditResponse: ServerInterface.prototype.readEditResponse,
                refreshProjectGallery: jest.fn().mockResolvedValue()
            },
            commitAfterPending: (id, repo, key, save) => save(),
            dispatchOnline: async (id, data, message, order, send) => {
                let result;
                try {
                    result = await send();
                } catch (_) {
                    result = { uncertain: true };
                }
                return result.uncertain
                    ? { success: true, offline: true, uncertain: true }
                    : result;
            },
            ...overrides
        };
        mockActivity.planet.planet = { OfflineCommitManager: manager };
        if (!mockActivity.planet.getCurrentGitRepoData)
            mockActivity.planet.getCurrentGitRepoData = () => ({ projectId });
        return manager;
    };

    beforeEach(() => {
        localStorage.clear();
        GitDropdownUI.gitStorage._reset();
        global.ErrorHandler = { recoverable: jest.fn() };
        iframeMessages = [];

        global.window.MBDialog = {
            alert: jest.fn().mockResolvedValue(true),
            prompt: jest.fn().mockResolvedValue("Test Input")
        };

        mockBtn = {
            id: "gitProjectBtn",
            style: {},
            setAttribute: jest.fn(),
            getAttribute: jest.fn(attr => {
                if (attr === "data-tooltip-id") return "tooltip-123";
                return null;
            }),
            addEventListener: jest.fn()
        };

        mockItemCreate = { id: "git-item-create", style: {} };
        mockItemCommit = { id: "git-item-commit", style: {} };
        mockItemHistory = { id: "git-item-history", style: {} };

        mockTooltipSpan = { textContent: "" };
        mockTooltipEl = {
            id: "tooltip-123",
            querySelector: jest.fn(selector => {
                if (selector === "span") return mockTooltipSpan;
                return null;
            })
        };

        mockIframe = {
            id: "planet-iframe",
            contentWindow: {
                postMessage: jest.fn(msg => {
                    iframeMessages.push(msg);
                    // Automatically simulate offline responses from iframe
                    if (msg.type === "MB_OFFLINE_CREATE") {
                        setTimeout(() => {
                            window.dispatchEvent(
                                new MessageEvent("message", {
                                    data: {
                                        type: "MB_OFFLINE_CREATE_RESULT",
                                        success: true,
                                        repository: msg.repoName
                                    },
                                    origin: window.location.origin
                                })
                            );
                        }, 5);
                    } else if (
                        msg.type === "MB_OFFLINE_COMMIT" ||
                        msg.type === "MB_OFFLINE_COMMIT_HELD" ||
                        msg.type === "MB_ONLINE_COMMIT"
                    ) {
                        setTimeout(() => {
                            window.dispatchEvent(
                                new MessageEvent("message", {
                                    data: {
                                        type: "MB_OFFLINE_COMMIT_RESULT",
                                        requestId: msg.requestId,
                                        success:
                                            msg.type !== "MB_ONLINE_COMMIT" ||
                                            Boolean(msg.projectId)
                                    },
                                    origin: window.location.origin
                                })
                            );
                        }, 5);
                    }
                })
            }
        };

        document.getElementById = jest.fn(id => {
            if (id === "gitProjectBtn") return mockBtn;
            if (id === "git-item-create") return mockItemCreate;
            if (id === "git-item-commit") return mockItemCommit;
            if (id === "git-item-history") return mockItemHistory;
            if (id === "tooltip-123") return mockTooltipEl;
            if (id === "planet-iframe") return mockIframe;
            return null;
        });

        mockActivity = {
            planet: {
                getCurrentProjectName: jest.fn(() => "")
            },
            saveLocally: jest.fn().mockResolvedValue(undefined),
            canvas: {
                toDataURL: jest.fn(() => "data:image/png;base64,abc")
            },
            prepareExport: jest.fn(() => JSON.stringify({ blocks: ["note1"] })),
            turtles: {
                running: jest.fn(() => false)
            },
            _doHardStopButton: jest.fn(),
            sendAllToTrash: jest.fn(),
            _allClear: jest.fn(),
            blocks: {
                loadNewBlocks: jest.fn(),
                runAfterLoad: jest.fn(callback => callback())
            }
        };

        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                status: 200,
                json: () =>
                    Promise.resolve({
                        success: true,
                        message: "Project updated successfully",
                        repository: "test-repo",
                        key: "key-123",
                        sha: "sha-new"
                    })
            })
        );

        gitDropdown = new GitDropdownUI();
        gitDropdown.init(mockActivity);
    });

    // ── 1. Toolbar State & Dynamic Tooltips ──────────────────────────────────
    describe("Toolbar Button & Tooltip Sync", () => {
        test("displays 'Start tracking my project' and create item when project is untracked", () => {
            gitDropdown._syncMenuState();

            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "Start tracking my project"
            );
            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "aria-label",
                "Start tracking my project"
            );
            expect(mockTooltipSpan.textContent).toBe("Start tracking my project");

            expect(mockItemCreate.style.display).toBe("list-item");
            expect(mockItemCommit.style.display).toBe("none");
            expect(mockItemHistory.style.display).toBe("none");
        });

        test("displays 'My project: <name>' and commit/history items when project is tracked", () => {
            localStorage.setItem("mbGitRepoName", "synth-beat");
            localStorage.setItem("mbGitDisplayName", "Synth Beat");

            gitDropdown._syncMenuState();

            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "My project: Synth Beat"
            );
            expect(mockTooltipSpan.textContent).toBe("My project: Synth Beat");

            expect(mockItemCreate.style.display).toBe("none");
            expect(mockItemCommit.style.display).toBe("list-item");
            expect(mockItemHistory.style.display).toBe("list-item");
        });

        test("resolves display name from planet.getCurrentProjectName dynamically", () => {
            localStorage.setItem("mbGitRepoName", "my-track");
            mockActivity.planet.getCurrentProjectName.mockReturnValue("Live Canvas Song");

            gitDropdown._syncMenuState();

            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "My project: Live Canvas Song"
            );
            expect(mockTooltipSpan.textContent).toBe("My project: Live Canvas Song");
        });

        test("hover (mouseenter) and focus events recalculate and update tooltip immediately", () => {
            const hoverListener = mockBtn.addEventListener.mock.calls.find(
                c => c[0] === "mouseenter"
            )[1];
            const focusListener = mockBtn.addEventListener.mock.calls.find(
                c => c[0] === "focus"
            )[1];

            // Change name behind the scenes
            localStorage.setItem("mbGitRepoName", "hover-test");
            mockActivity.planet.getCurrentProjectName.mockReturnValue("Hovered Name");

            hoverListener();
            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "My project: Hovered Name"
            );
            expect(mockTooltipSpan.textContent).toBe("My project: Hovered Name");

            mockActivity.planet.getCurrentProjectName.mockReturnValue("Focused Name");
            focusListener();
            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "My project: Focused Name"
            );
            expect(mockTooltipSpan.textContent).toBe("My project: Focused Name");
        });

        test("clearForNewProject removes all session keys and resets button immediately", () => {
            localStorage.setItem("mbGitRepoName", "active-repo");
            localStorage.setItem("mbGitHashedKey", "active-key");
            localStorage.setItem("mbGitDisplayName", "Active Name");
            localStorage.setItem("mbGitLastSavedHash", "hash-1");
            localStorage.setItem("mbGitCurrentSha", "sha-1");
            localStorage.setItem("mbGitCurrentDraftId", "draft-1");
            localStorage.setItem("mbGitCurrentProjectId", "proj-1");

            gitDropdown.clearForNewProject();

            expect(localStorage.getItem("mbGitRepoName")).toBeNull();
            expect(localStorage.getItem("mbGitHashedKey")).toBeNull();
            expect(localStorage.getItem("mbGitDisplayName")).toBeNull();
            expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentSha")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentDraftId")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentProjectId")).toBeNull();

            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "Start tracking my project"
            );
            expect(mockTooltipSpan.textContent).toBe("Start tracking my project");
        });
    });

    // ── 2. Track My Project Flow (Online & Offline) ──────────────────────────
    describe("Track My Project (_doCreate)", () => {
        test("creates repo online and dispatches MB_GIT_CREATED to iframe", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);

            global.fetch.mockResolvedValueOnce({
                ok: true,
                status: 201,
                json: () =>
                    Promise.resolve({
                        success: true,
                        repository: "my-track-123",
                        key: "secret-key-123"
                    })
            });

            await gitDropdown._doCreate("my-track-123", "My Track", "A cool track");

            expect(global.fetch).toHaveBeenCalledWith(
                expect.stringContaining("/api/github/create"),
                expect.objectContaining({
                    method: "POST",
                    body: expect.stringContaining("my-track-123")
                })
            );

            expect(localStorage.getItem("mbGitRepoName")).toBe("my-track-123");
            expect(localStorage.getItem("mbGitHashedKey")).toBe("secret-key-123");
            expect(localStorage.getItem("mbGitDisplayName")).toBe("My Track");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: "MB_GIT_CREATED",
                    repoName: "my-track-123",
                    hashedKey: "secret-key-123",
                    displayName: "My Track"
                }),
                "*"
            );
        });

        test("queues repo creation offline via MB_OFFLINE_CREATE when offline", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);

            await gitDropdown._doCreate("offline-track-456", "Offline Track", "Made offline");

            expect(global.fetch).not.toHaveBeenCalled();
            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: "MB_OFFLINE_CREATE",
                    repoName: "offline-track-456",
                    projectName: "Offline Track",
                    thumbnail: "data:image/png;base64,abc"
                }),
                "*"
            );

            expect(localStorage.getItem("mbGitRepoName")).toBe("offline-track-456");
            expect(localStorage.getItem("mbGitDisplayName")).toBe("Offline Track");
        });

        test("preserves the thumbnail when creation falls back offline", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockRejectedValueOnce(new TypeError("Network failed"));

            await gitDropdown._doCreate("fallback-track", "Fallback Track", "Made offline");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: "MB_OFFLINE_CREATE",
                    thumbnail: "data:image/png;base64,abc"
                }),
                "*"
            );
        });

        test("saves a fresh project before queuing offline tracking", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            let finishSave;
            mockActivity.saveLocally = jest.fn(
                () => new Promise(resolve => (finishSave = resolve))
            );

            const create = gitDropdown._doCreate("first-track", "First Track", "Made offline");
            await Promise.resolve();

            expect(mockActivity.saveLocally).toHaveBeenCalledTimes(1);
            expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalled();
            expect(mockActivity.canvas.toDataURL).not.toHaveBeenCalled();

            finishSave();
            await create;
            expect(mockActivity.canvas.toDataURL).toHaveBeenCalledWith("image/png");
            expect(localStorage.getItem("mbGitRepoName")).toBe("first-track");
        });

        test("reports a failed save without queuing offline tracking", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            const showToast = jest.spyOn(gitDropdown, "_showToast");
            mockActivity.saveLocally.mockRejectedValue(new Error("Storage unavailable"));

            await gitDropdown._doCreate("failed-track", "Failed Track", "Made offline");

            expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalled();
            expect(showToast).toHaveBeenCalledWith(
                "Could not save your project. Please try again.",
                "error"
            );
        });

        test("does not queue when local storage reports a failed save", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            const showToast = jest.spyOn(gitDropdown, "_showToast");
            mockActivity.saveLocally.mockResolvedValue(false);

            await gitDropdown._doCreate("failed-track", "Failed Track", "Made offline");

            expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalled();
            expect(showToast).toHaveBeenCalledWith(
                "Could not save your project. Please try again.",
                "error"
            );
        });

        describe("when the repo name is already taken", () => {
            const taken = () =>
                Promise.resolve({ ok: false, status: 422, json: () => Promise.resolve({}) });
            const created = repository =>
                Promise.resolve({
                    ok: true,
                    status: 201,
                    json: () => Promise.resolve({ success: true, repository, key: "key-1" })
                });
            const sentNames = () =>
                global.fetch.mock.calls
                    .filter(c => String(c[0]).endsWith("/create"))
                    .map(c => JSON.parse(c[1].body).repoName);

            beforeEach(() => {
                jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            });

            test("does not retry when the first name is free", async () => {
                global.fetch.mockImplementationOnce(() => created("my-song"));

                await gitDropdown._doCreate("my-song", "My Song", "desc");

                expect(sentNames()).toEqual(["my-song"]);
                expect(localStorage.getItem("mbGitRepoName")).toBe("my-song");
            });

            test("retries once with a short suffix and keeps the display name", async () => {
                jest.spyOn(Math, "random").mockReturnValue(0.5);
                global.fetch
                    .mockImplementationOnce(taken)
                    .mockImplementationOnce(() => created(undefined));

                await gitDropdown._doCreate("my-song", "My Song", "desc");

                const names = sentNames();
                expect(names).toHaveLength(2);
                expect(names[0]).toBe("my-song");
                expect(names[1]).toMatch(/^my-song-[a-z0-9]{4}$/);
                expect(localStorage.getItem("mbGitRepoName")).toBe(names[1]);
                expect(localStorage.getItem("mbGitDisplayName")).toBe("My Song");
                expect(window.MBDialog.alert).not.toHaveBeenCalled();
            });

            test("keeps the name within 100 characters when adding the suffix", async () => {
                global.fetch
                    .mockImplementationOnce(taken)
                    .mockImplementationOnce(() => created(undefined));

                await gitDropdown._doCreate("a".repeat(100), "Long", "desc");

                expect(sentNames()[1].length).toBeLessThanOrEqual(100);
            });

            test("still asks the user to rename when the retry is taken too", async () => {
                global.fetch.mockImplementationOnce(taken).mockImplementationOnce(taken);

                await gitDropdown._doCreate("my-song", "My Song", "desc");

                expect(sentNames()).toHaveLength(2);
                expect(window.MBDialog.alert).toHaveBeenCalledWith(
                    expect.stringContaining("That name is already taken"),
                    "Name Already Taken"
                );
                expect(localStorage.getItem("mbGitRepoName")).toBeNull();
            });
        });
    });

    // ── 3. Save a Moment Flow (Online & Offline) ────────────────────────────
    describe("Repo name from the project name (_sanitizeRepoName)", () => {
        test("keeps latin names as before", () => {
            expect(gitDropdown._sanitizeRepoName("My Song!")).toBe("my-song");
        });

        test("drops accents instead of splitting the word", () => {
            expect(gitDropdown._sanitizeRepoName("Canción")).toBe("cancion");
            expect(gitDropdown._sanitizeRepoName("Café Crème")).toBe("cafe-creme");
        });

        test("maps letters that NFKD does not split", () => {
            expect(gitDropdown._sanitizeRepoName("Łódź")).toBe("lodz");
            expect(gitDropdown._sanitizeRepoName("Ørsted")).toBe("orsted");
            expect(gitDropdown._sanitizeRepoName("Straße")).toBe("strasse");
            expect(gitDropdown._sanitizeRepoName("Đorđe")).toBe("dorde");
            expect(gitDropdown._sanitizeRepoName("Æsir")).toBe("aesir");
            expect(gitDropdown._sanitizeRepoName("Cœur")).toBe("coeur");
        });

        test("returns an empty string for names with no latin letters or digits", () => {
            expect(gitDropdown._sanitizeRepoName("私の曲")).toBe("");
            expect(gitDropdown._sanitizeRepoName("Мой проект")).toBe("");
        });

        test("gives the same result for the same name", () => {
            expect(gitDropdown._sanitizeRepoName("Łódź Song")).toBe(
                gitDropdown._sanitizeRepoName("Łódź Song")
            );
        });

        test("never ends with a dash after cutting to 100 characters", () => {
            const slug = gitDropdown._sanitizeRepoName("a".repeat(99) + " b");
            expect(slug.length).toBeLessThanOrEqual(100);
            expect(slug.endsWith("-")).toBe(false);
        });
    });

    describe("Fallback repo name (_fallbackRepoName)", () => {
        test("gives two different names even in the same millisecond", () => {
            const now = jest.spyOn(Date, "now").mockReturnValue(1000);
            const random = jest.spyOn(Math, "random");
            random.mockReturnValueOnce(0.1).mockReturnValueOnce(0.2);

            const first = gitDropdown._fallbackRepoName();
            const second = gitDropdown._fallbackRepoName();

            expect(first).toMatch(/^my-music-project-[a-z0-9]+-[a-z0-9]{4}$/);
            expect(second).toMatch(/^my-music-project-[a-z0-9]+-[a-z0-9]{4}$/);
            expect(first).not.toBe(second);
            now.mockRestore();
            random.mockRestore();
        });

        test("never ends with a dash, even if Math.random returns 0", () => {
            const random = jest.spyOn(Math, "random").mockReturnValue(0);
            expect(gitDropdown._fallbackRepoName()).toMatch(/^my-music-project-[a-z0-9]+-0000$/);
            random.mockRestore();
        });

        test("is used by the create flow when the name has no latin letters", async () => {
            window.MBDialog.prompt
                .mockResolvedValueOnce("私の曲")
                .mockResolvedValueOnce("my description");
            jest.spyOn(gitDropdown, "_fallbackRepoName").mockReturnValue("fallback-name");
            const create = jest.spyOn(gitDropdown, "_doCreate").mockResolvedValue();

            await gitDropdown._showCreateFlow();

            expect(create).toHaveBeenCalledWith("fallback-name", "私の曲", "my description");
        });

        test("is used when only digits are left of a non-latin name", async () => {
            window.MBDialog.prompt
                .mockResolvedValueOnce("私の曲 1")
                .mockResolvedValueOnce("my description");
            jest.spyOn(gitDropdown, "_fallbackRepoName").mockReturnValue("fallback-name");
            const create = jest.spyOn(gitDropdown, "_doCreate").mockResolvedValue();

            await gitDropdown._showCreateFlow();

            expect(create).toHaveBeenCalledWith("fallback-name", "私の曲 1", "my description");
        });

        test("is not used by the create flow for latin names", async () => {
            window.MBDialog.prompt
                .mockResolvedValueOnce("My Song")
                .mockResolvedValueOnce("my description");
            const fallback = jest.spyOn(gitDropdown, "_fallbackRepoName");
            const create = jest.spyOn(gitDropdown, "_doCreate").mockResolvedValue();

            await gitDropdown._showCreateFlow();

            expect(fallback).not.toHaveBeenCalled();
            expect(create).toHaveBeenCalledWith("my-song", "My Song", "my description");
        });
    });

    describe("Save a Moment (_doCommit)", () => {
        test.each(["", "[[", null])(
            "does not replace a failed export (%p) with an empty save",
            async exported => {
                mockActivity.prepareExport.mockReturnValue(exported);
                const draft = jest.spyOn(gitDropdown, "_saveOfflineDraft");
                const toast = jest.spyOn(gitDropdown, "_showToast").mockImplementation();
                expect(await gitDropdown._doCommit("repo", "key", "save")).toBe(false);
                expect(global.fetch).not.toHaveBeenCalled();
                expect(draft).not.toHaveBeenCalled();
                expect(toast).toHaveBeenCalledWith(expect.any(String), "error");
            }
        );

        test("saves an ordinary draft if connectivity is lost while waiting in the queue", async () => {
            let offline = false;
            jest.spyOn(gitDropdown, "_isOffline").mockImplementation(() => offline);
            const snapshot = gitDropdown._getProjectData();
            const draft = jest.spyOn(gitDropdown, "_saveOfflineDraft").mockResolvedValue(true);
            const manager = useSaveQueue("p1", {
                reserveSave: () => 42,
                commitAfterPending: jest.fn((id, repo, key, save) => {
                    offline = true;
                    return save();
                }),
                server: {
                    commitProject: jest.fn(),
                    readEditResponse: ServerInterface.prototype.readEditResponse
                }
            });
            expect(await gitDropdown._doCommit("repo", "key", "save")).toBe(true);
            expect(global.fetch).not.toHaveBeenCalled();
            expect(draft).toHaveBeenCalledWith(
                "repo",
                "key",
                snapshot,
                "save",
                "p1",
                expect.any(String),
                42,
                false,
                manager.server
            );
        });

        test("does not send a PUT if the repository changes while the save intent is stored", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            const project = { GitRepoData: { repoName: "original" } };
            useSaveQueue("p1", {
                storage: { data: { Projects: { p1: project } } },
                dispatchOnline: async (id, data, message, order, send) => {
                    project.GitRepoData.repoName = "replacement";
                    return send();
                }
            });
            const toast = jest.spyOn(gitDropdown, "_showToast");

            await expect(gitDropdown._doCommit("original", "key", "save")).resolves.toBe(false);
            expect(global.fetch).not.toHaveBeenCalled();
            expect(toast).toHaveBeenCalledWith(
                "The project's repository changed. Reopen the project before saving.",
                "error"
            );
        });

        test("waits for Planet's save queue and retains the captured project snapshot", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue({ projectId: "p1" });
            let resume;
            const pending = new Promise(resolve => {
                resume = resolve;
            });
            const commitAfterPending = jest.fn(async (id, repo, key, save) => {
                await pending;
                return save();
            });
            useSaveQueue("p1", { commitAfterPending, reserveSave: () => 42 });
            const saving = gitDropdown._doCommit("my-repo", "my-key", "New save");
            const originalHash = gitDropdown._dirtyCheckHash(mockActivity.prepareExport());
            expect(global.fetch).not.toHaveBeenCalled();
            mockActivity.prepareExport.mockReturnValue("different project data");
            resume();
            expect(await saving).toBe(true);
            expect(commitAfterPending).toHaveBeenCalledWith(
                "p1",
                "my-repo",
                "my-key",
                expect.any(Function),
                42,
                expect.any(Function),
                expect.any(Function)
            );
            const request = global.fetch.mock.calls.find(call => call[1]?.method === "PUT");
            expect(JSON.parse(request[1].body).projectData).toEqual({ blocks: ["note1"] });
            expect(gitDropdown._getLastSavedHash()).toBe(originalHash);
        });

        test("does not bypass a failed pending sync with an online write", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            useSaveQueue("p1", {
                commitAfterPending: jest.fn().mockRejectedValue(new Error("sync failed"))
            });
            expect(await gitDropdown._doCommit("my-repo", "my-key", "New save")).toBe(false);
            expect(global.fetch).not.toHaveBeenCalled();
        });

        test("does not turn a pending-sync server rejection into an offline save", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            const offline = jest.spyOn(gitDropdown, "_saveOfflineDraft");
            useSaveQueue("p1", {
                commitAfterPending: jest.fn((id, repo, key, save, order, fallback) =>
                    fallback(new Error("FORBIDDEN"))
                )
            });
            expect(await gitDropdown._doCommit("repo", "key", "save")).toBe(false);
            expect(offline).not.toHaveBeenCalled();
        });

        test.each(["ERROR_CONNECTION_FAILURE", "Bad Gateway"])(
            "keeps the captured snapshot offline on %s",
            async error => {
                jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
                const snapshot = gitDropdown._getProjectData();
                const fallback = jest
                    .spyOn(gitDropdown, "_saveOfflineDraft")
                    .mockResolvedValue(true);
                const manager = useSaveQueue("p1", {
                    reserveSave: () => 43,
                    commitAfterPending: jest.fn((id, repo, key, save, order, onFailure) =>
                        onFailure(
                            Object.assign(new Error(error), {
                                uncertain: error === "Bad Gateway"
                            })
                        )
                    )
                });
                expect(await gitDropdown._doCommit("repo", "key", "save")).toBe(true);
                expect(global.fetch).not.toHaveBeenCalled();
                expect(fallback).toHaveBeenCalledWith(
                    "repo",
                    "key",
                    snapshot,
                    "save",
                    "p1",
                    expect.any(String),
                    43,
                    false,
                    manager.server
                );
            }
        );

        test.each([true, false])(
            "queues an offline save before a later online save: stored=%s",
            async stored => {
                const manager = Object.create(OfflineCommitManager.prototype);
                manager._projectOperations = new Map();
                manager._draftOrders = new Map();
                manager._draftWrites = new Map();
                manager._pendingStatusWrites = new Map();
                manager._saveSequence = 0;
                manager._monitor = { isOnline: false };
                manager.storage = {
                    save: jest.fn().mockResolvedValue(),
                    data: {
                        Projects: { p1: { commitDrafts: [], GitRepoData: { repoName: "repo" } } }
                    }
                };
                manager.server = {
                    offlineManager: manager,
                    readEditResponse: ServerInterface.prototype.readEditResponse,
                    commitProject: ServerInterface.prototype.commitProject
                };
                mockActivity.planet.planet = { OfflineCommitManager: manager };
                jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue({ projectId: "p1" });
                jest.spyOn(gitDropdown, "_isOffline").mockImplementation(() => !manager.isOnline);
                const events = [];
                let release, entered;
                const pause = new Promise(resolve => {
                    release = resolve;
                });
                const started = new Promise(resolve => {
                    entered = resolve;
                });
                manager.saveDraft = jest.fn(async (id, data, message, order) => {
                    entered();
                    await pause;
                    if (!stored) return { saved: false, reason: "cap" };
                    manager.storage.data.Projects.p1.commitDrafts.push({
                        id: "A",
                        status: "pending"
                    });
                    manager._draftOrders.set("A", order);
                    events.push("draft A");
                    return { saved: true };
                });
                manager._syncPending = jest.fn(async () => {
                    events.push("sync A");
                    manager.storage.data.Projects.p1.commitDrafts[0].status = "synced";
                    return { success: true, synced: 1 };
                });
                global.fetch.mockImplementation(async () => {
                    events.push("write B");
                    return {
                        ok: true,
                        json: async () => ({ message: "Project updated successfully" })
                    };
                });
                const first = gitDropdown._doCommit("repo", "key", "A");
                await started;
                manager._monitor.isOnline = true;
                const second = gitDropdown._doCommit("repo", "key", "B");
                await Promise.resolve();
                expect(events).toEqual([]);
                expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalled();
                release();
                expect(await Promise.all([first, second])).toEqual([stored, true]);
                expect(events).toEqual(stored ? ["draft A", "sync A", "write B"] : ["write B"]);
            }
        );

        test.each([false, true])(
            "keeps the snapshot when a receipt cannot flush (offline=%s)",
            async offline => {
                const manager = Object.create(OfflineCommitManager.prototype);
                manager._projectOperations = new Map();
                const receipt = { id: "a", attemptId: "first", outcome: "synced" };
                manager._pendingStatusWrites = new Map([["p1", receipt]]);
                manager._saveSequence = 0;
                manager.storage = {
                    save: jest.fn().mockRejectedValue(new Error("quota exceeded"))
                };
                manager.server = {
                    commitProject: jest.fn((id, repo, key, data, message, callback) =>
                        callback({ success: true })
                    )
                };
                mockActivity.planet.planet = { OfflineCommitManager: manager };
                jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue({ projectId: "p1" });
                jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(offline);
                expect(await gitDropdown._doCommit("repo", "key", "save")).toBe(true);
                expect(global.fetch).not.toHaveBeenCalled();
                expect(manager.server.commitProject).toHaveBeenCalledTimes(1);
                expect(manager.server.commitProject.mock.calls[0]).toEqual([
                    "p1",
                    "repo",
                    "key",
                    { blocks: ["note1"] },
                    "save",
                    expect.any(Function),
                    true,
                    expect.any(Number),
                    false
                ]);
                expect(manager._pendingStatusWrites.has("p1")).toBe(true);
            }
        );

        const savePhases = [
            "disconnected before dispatch",
            "intent write failed",
            "pending sync failed",
            "uncertain PUT"
        ];
        test.each(savePhases)(
            "waits past the bridge deadline for the real draft result: %s",
            async phase => {
                jest.useFakeTimers();
                try {
                    const manager = Object.create(OfflineCommitManager.prototype);
                    manager._projectOperations = new Map();
                    manager._draftOrders = new Map();
                    manager._draftWrites = new Map();
                    manager._pendingStatusWrites = new Map();
                    manager._saveSequence = 0;
                    manager._monitor = { isOnline: true };
                    manager.storage = {
                        data: {
                            Projects: {
                                p1: { commitDrafts: [], GitRepoData: { repoName: "repo" } }
                            }
                        },
                        save: jest.fn().mockResolvedValue(),
                        updateDraftStatus: jest.fn().mockResolvedValue()
                    };
                    manager.server = {
                        offlineManager: manager,
                        readEditResponse: ServerInterface.prototype.readEditResponse,
                        commitProject: ServerInterface.prototype.commitProject,
                        reconcileEditProject: ServerInterface.prototype.reconcileEditProject,
                        editProject: jest.fn((repo, key, data, message, callback) => {
                            events.push(`upload ${message}`);
                            callback({ success: true });
                        })
                    };
                    jest.spyOn(manager, "refreshCache").mockResolvedValue();
                    if (phase === "pending sync failed") {
                        jest.spyOn(manager, "_pendingDraftIds").mockReturnValueOnce(
                            new Set(["older"])
                        );
                        jest.spyOn(manager, "_syncPending").mockResolvedValueOnce({
                            success: false,
                            error: "ERROR_CONNECTION_FAILURE"
                        });
                    }
                    mockActivity.planet.planet = { OfflineCommitManager: manager };
                    jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue({
                        projectId: "p1"
                    });
                    const offline = jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
                    if (phase === "disconnected before dispatch")
                        offline.mockReturnValueOnce(false).mockReturnValueOnce(true);
                    if (phase === "intent write failed")
                        manager.storage.save.mockRejectedValueOnce(new Error("local write failed"));
                    const events = [];
                    let release, entered;
                    const pause = new Promise(resolve => {
                        release = resolve;
                    });
                    const started = new Promise(resolve => {
                        entered = resolve;
                    });
                    let intentAtDispatch;
                    let savesAtDispatch;
                    manager.storage.addCommitDraft = jest.fn(async (id, draft) => {
                        if (draft.message === "A") {
                            entered();
                            await pause;
                        }
                        manager.storage.data.Projects.p1.commitDrafts.push(draft);
                        events.push(`stored ${draft.message}`);
                        return true;
                    });
                    global.fetch.mockImplementation(async () => {
                        events.push("write B");
                        return {
                            ok: true,
                            json: async () => ({ message: "Project updated successfully" })
                        };
                    });
                    if (phase === "uncertain PUT")
                        global.fetch.mockImplementationOnce(async () => {
                            savesAtDispatch = manager.storage.save.mock.calls.length;
                            intentAtDispatch = {
                                ...manager.storage.data.Projects.p1.commitDrafts[0]
                            };
                            entered();
                            await pause;
                            return { ok: false, status: 502, text: async () => "{}" };
                        });
                    const toast = jest.spyOn(gitDropdown, "_showToast");
                    const first = gitDropdown._doCommit("repo", "key", "A");
                    let settled = false;
                    first.then(() => {
                        settled = true;
                    });
                    await Promise.race([started, first]);
                    expect(settled).toBe(false);
                    const second = gitDropdown._doCommit("repo", "key", "B");
                    await jest.advanceTimersByTimeAsync(10_001);
                    expect(events).toEqual([]);
                    expect(settled).toBe(false);
                    expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalled();
                    release();
                    expect(await Promise.all([first, second])).toEqual([true, true]);
                    if (phase === "uncertain PUT") {
                        expect(savesAtDispatch).toBeGreaterThan(0);
                        expect(intentAtDispatch).toMatchObject({
                            message: "A",
                            reconcileBeforeRetry: true
                        });
                    }
                    expect(events).toEqual(
                        phase === "uncertain PUT"
                            ? ["stored B"]
                            : ["stored A", "upload A", "write B"]
                    );
                    const firstDraft = manager.storage.data.Projects.p1.commitDrafts[0];
                    expect(firstDraft.status).toBe(
                        phase === "uncertain PUT" ? "pending" : "synced"
                    );
                    if (phase === "uncertain PUT") {
                        expect(firstDraft.reconcileBeforeRetry).toBe(true);
                        expect(
                            manager.storage.data.Projects.p1.commitDrafts[1].reconcileBeforeRetry
                        ).toBeUndefined();
                        expect(toast).toHaveBeenLastCalledWith(
                            expect.stringContaining("syncing is paused"),
                            "info"
                        );
                    }
                    expect(manager._projectOperations.size).toBe(0);
                } finally {
                    jest.useRealTimers();
                }
            }
        );

        test("commits to backend online and updates session hashes", async () => {
            const manager = useSaveQueue();
            const gallery = { cache: { "my-repo": { ProjectData: ["old"] } } };
            Object.assign(manager.server, {
                Planet: { GlobalPlanet: gallery },
                projectVersions: new Map(),
                _queueMetadataWrite: async () => {}
            });
            const refresh = manager.server.refreshProjectGallery.mockImplementation(
                ServerInterface.prototype.refreshProjectGallery
            );
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);

            global.fetch.mockResolvedValueOnce({
                ok: true,
                status: 200,
                json: () =>
                    Promise.resolve({
                        message: "Project updated successfully",
                        sha: "commit-sha-789"
                    })
            });

            const saved = await gitDropdown._doCommit("my-repo", "my-key", "Added baseline melody");

            expect(global.fetch).toHaveBeenCalledWith(
                expect.stringContaining("/api/github/edit"),
                expect.objectContaining({
                    method: "PUT",
                    body: expect.stringContaining("Added baseline melody")
                })
            );

            expect(localStorage.getItem("mbGitLastSavedHash:p1")).toBeTruthy();
            expect(localStorage.getItem("mbGitCurrentSha:p1")).toBeNull();
            expect(saved).toBe(true);
            expect(refresh).toHaveBeenCalledWith("my-repo");
            expect(gallery.cache["my-repo"].ProjectData).toBeNull();
        });

        test("saves commit draft via MB_OFFLINE_COMMIT when offline", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);

            const saved = await gitDropdown._doCommit("my-repo", "my-key", "Offline snapshot 1");

            expect(global.fetch).not.toHaveBeenCalled();
            expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_GIT_UPDATED" }),
                expect.any(String)
            );
            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: "MB_OFFLINE_COMMIT",
                    repoName: "my-repo",
                    commitMessage: "Offline snapshot 1"
                }),
                window.location.origin
            );
            expect(saved).toBe(true);
        });

        test.each([false, true])(
            "describes the offline draft's actual sync state: uncertain=%s",
            async uncertain => {
                const toast = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
                expect(
                    await gitDropdown._saveOfflineDraft(
                        "repo",
                        "key",
                        [],
                        "save",
                        undefined,
                        "hash",
                        1,
                        uncertain
                    )
                ).toBe(true);
                expect(toast).toHaveBeenLastCalledWith(
                    uncertain
                        ? "Saved locally. The earlier online save is unconfirmed; syncing is paused."
                        : "Saved offline ✔ — will sync when you reconnect.",
                    uncertain ? "info" : "success"
                );
            }
        );

        test.each([true, false])(
            "preserves successful saves when hash storage fails: offline=%s",
            async offline => {
                jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(offline);
                jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue({ projectId: "p1" });
                global.fetch.mockResolvedValue({
                    ok: true,
                    json: async () => ({ message: "Project updated successfully" })
                });
                const writeHash = jest
                    .spyOn(gitDropdown, "_setLastSavedHash")
                    .mockImplementation(() => {
                        throw new DOMException("Quota exceeded", "QuotaExceededError");
                    });
                const prepareExport = jest.spyOn(mockActivity, "prepareExport");
                const saved = await gitDropdown._doCommit("repo", "key", "save");
                expect(saved).toBe(true);
                expect(writeHash).toHaveBeenCalled();
                expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(expect.any(Error), {
                    operation: "gitSavedSnapshotHash"
                });
                // Capturing the snapshot and its hash must not re-export during acknowledgement.
                expect(prepareExport).toHaveBeenCalledTimes(1);
            }
        );

        test.each([true, false])(
            "an older acknowledgement cannot replace a newer successful hash: %s",
            async newerSuccess => {
                const replies = [];
                jest.spyOn(gitDropdown, "_waitForMessage").mockImplementation(
                    () => new Promise(resolve => replies.push(resolve))
                );
                const first = gitDropdown._saveOfflineDraft(
                    "repo",
                    "key",
                    [],
                    "A",
                    undefined,
                    "hash-A",
                    1
                );
                const second = gitDropdown._saveOfflineDraft(
                    "repo",
                    "key",
                    [],
                    "C",
                    undefined,
                    "hash-C",
                    2
                );
                replies[1]({ success: newerSuccess, error: "OFFLINE_DRAFT_CAP_REACHED" });
                await second;
                replies[0]({ success: true });
                await first;
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                    newerSuccess ? "hash-C" : "hash-A"
                );
            }
        );

        test.each(["fetch", "error body"])(
            "bounds a stalled toolbar %s while the browser stays online",
            async phase => {
                jest.useFakeTimers();
                jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
                jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
                useSaveQueue();
                const remove = jest.spyOn(window, "removeEventListener");
                global.fetch.mockImplementationOnce((url, { signal }) => {
                    const stalled = () =>
                        new Promise((resolve, reject) => {
                            signal.addEventListener("abort", () =>
                                reject(new DOMException("aborted", "AbortError"))
                            );
                        });
                    return phase === "fetch"
                        ? stalled()
                        : Promise.resolve({ ok: false, status: 500, text: stalled });
                });
                try {
                    const result = gitDropdown._doCommit("repo", "key", "save");
                    await jest.advanceTimersByTimeAsync(gitDropdown.RequestTimeout);
                    await expect(result).resolves.toBe(true);
                    expect(localStorage.getItem("mbGitLastSavedHash:p1")).toBeTruthy();
                    expect(remove).toHaveBeenCalledWith("offline", expect.any(Function));
                    expect(jest.getTimerCount()).toBe(0);
                } finally {
                    jest.useRealTimers();
                }
            }
        );

        test.each(["slow storage", "disconnect", "cleanup failure"])(
            "handles %s before or after the PUT",
            async phase => {
                jest.useFakeTimers();
                try {
                    const manager = {
                        server: {
                            readEditResponse: ServerInterface.prototype.readEditResponse,
                            refreshProjectGallery: jest.fn().mockResolvedValue()
                        },
                        commitAfterPending: (id, repo, key, save) => save(),
                        dispatchOnline: async (id, data, msg, order, send) => {
                            await new Promise(resolve =>
                                setTimeout(resolve, gitDropdown.RequestTimeout + 1)
                            );
                            const result = await send();
                            return result.skipped
                                ? { success: true, offline: true, cleanupPending: true }
                                : { ...result, cleanupPending: phase === "cleanup failure" };
                        }
                    };
                    mockActivity.planet.planet = { OfflineCommitManager: manager };
                    jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue({
                        projectId: "p1"
                    });
                    jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
                    jest.spyOn(gitDropdown, "_prefetchCommits").mockImplementation(() => {});
                    const toast = jest.spyOn(gitDropdown, "_showToast");
                    global.fetch.mockResolvedValue({
                        ok: true,
                        json: async () => ({ message: "Project updated successfully" })
                    });
                    if (phase === "cleanup failure")
                        jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
                            throw new Error("denied");
                        });
                    const result = gitDropdown._doCommit("repo", "key", "save");
                    await jest.advanceTimersByTimeAsync(gitDropdown.RequestTimeout);
                    expect(global.fetch).not.toHaveBeenCalled();
                    if (phase === "disconnect") window.dispatchEvent(new Event("offline"));
                    await jest.advanceTimersByTimeAsync(1);
                    await expect(result).resolves.toBe(true);
                    if (phase === "disconnect") {
                        expect(global.fetch).not.toHaveBeenCalled();
                        expect(toast).toHaveBeenLastCalledWith(
                            expect.stringContaining("Retry status"),
                            "info"
                        );
                    } else {
                        expect(global.fetch).toHaveBeenCalledTimes(1);
                        if (phase === "cleanup failure")
                            expect(toast).toHaveBeenLastCalledWith(
                                expect.stringContaining("Saved online"),
                                "info"
                            );
                    }
                } finally {
                    jest.useRealTimers();
                }
            }
        );

        test("reports a rejected direct draft write as a local failure", async () => {
            const toast = jest.spyOn(gitDropdown, "_showToast");
            const server = { commitProject: jest.fn().mockRejectedValue(new Error("disk")) };
            await expect(
                gitDropdown._saveOfflineDraft("r", "k", [], "m", "p", null, 1, false, server)
            ).resolves.toBe(false);
            expect(toast).toHaveBeenLastCalledWith(expect.stringContaining("locally"), "error");
        });

        test("a lost offline reply settles the save without restoring over the current edit", async () => {
            jest.useFakeTimers();
            try {
                mockIframe.contentWindow.postMessage.mockImplementation(() => {});
                const toast = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
                const save = gitDropdown._saveOfflineDraft("repo", "key", "A", "first");
                await jest.advanceTimersByTimeAsync(gitDropdown.RequestTimeout * 7);
                await expect(save).resolves.toBe(false);
                expect(toast).toHaveBeenLastCalledWith(
                    expect.stringContaining("timed out"),
                    "error"
                );
                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(jest.getTimerCount()).toBe(0);
            } finally {
                jest.useRealTimers();
            }
        });

        test("matches concurrent offline replies to their own requests", async () => {
            mockIframe.contentWindow.postMessage.mockImplementation(() => {});
            const first = gitDropdown._saveOfflineDraft("repo", "key", "A", "first");
            const second = gitDropdown._saveOfflineDraft("repo", "key", "C", "second");
            const requests = mockIframe.contentWindow.postMessage.mock.calls.map(call => call[0]);
            expect(requests[0].requestId).not.toBe(requests[1].requestId);
            const reply = (request, success) =>
                window.dispatchEvent(
                    new MessageEvent("message", {
                        origin: window.location.origin,
                        data: {
                            type: "MB_OFFLINE_COMMIT_RESULT",
                            requestId: request.requestId,
                            success,
                            error: success ? undefined : "OFFLINE_DRAFT_CAP_REACHED"
                        }
                    })
                );
            reply(requests[1], true);
            reply(requests[0], false);
            await expect(first).resolves.toBe(false);
            await expect(second).resolves.toBe(true);
        });

        test("reports a failed offline draft when the five-draft limit is reached", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
                success: false,
                error: "OFFLINE_DRAFT_CAP_REACHED"
            });

            const saved = await gitDropdown._doCommit("my-repo", "my-key", "Sixth snapshot");

            expect(saved).toBe(false);
            expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();
        });

        test("aborts an in-flight toolbar write on the browser offline event", async () => {
            useSaveQueue();
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockImplementationOnce(
                (url, { signal }) =>
                    new Promise((resolve, reject) => {
                        signal.addEventListener("abort", () =>
                            reject(new DOMException("aborted", "AbortError"))
                        );
                    })
            );
            const result = gitDropdown._doCommit("repo", "key", "save");
            window.dispatchEvent(new Event("offline"));
            await expect(result).resolves.toBe(true);
            expect(localStorage.getItem("mbGitLastSavedHash:p1")).toBeTruthy();
        });

        test("hands online saves to Planet when its manager is unavailable directly", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue({ projectId: "p1" });
            const saved = await gitDropdown._doCommit("my-repo", "my-key", "Startup");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: "MB_ONLINE_COMMIT",
                    projectId: "p1",
                    commitMessage: "Startup",
                    repoName: "my-repo",
                    thumbnail: "data:image/png;base64,abc"
                }),
                window.location.origin
            );
            expect(saved).toBe(true);
            expect(global.fetch).not.toHaveBeenCalled();
        });

        test("reports a permission failure when the server rejects the commit", async () => {
            useSaveQueue();
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 401,
                json: () => Promise.resolve({ message: "Unauthorized" })
            });
            const showToast = jest.spyOn(gitDropdown, "_showToast");

            const saved = await gitDropdown._doCommit("my-repo", "my-key", "Denied moment");

            expect(saved).toBe(false);
            expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_GIT_UPDATED" }),
                expect.any(String)
            );
            expect(showToast).toHaveBeenCalledWith(
                "You don't have permission to save this project.",
                "error"
            );
        });

        test("keeps a local copy when the server returns an ambiguous error status", async () => {
            useSaveQueue();
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 500,
                json: () => Promise.resolve({ message: "Server exploded" })
            });
            const showToast = jest.spyOn(gitDropdown, "_showToast");

            const saved = await gitDropdown._doCommit("my-repo", "my-key", "Broken moment");

            expect(saved).toBe(true);
            expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_GIT_UPDATED" }),
                expect.any(String)
            );
            expect(showToast).toHaveBeenCalledWith(
                expect.stringContaining("earlier online save is unconfirmed"),
                "info"
            );
        });

        test("reports a failed offline draft when the planet frame is unavailable", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            const showToast = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            document.getElementById.mockReturnValueOnce(null);

            const saved = await gitDropdown._doCommit("my-repo", "my-key", "No frame");

            expect(saved).toBe(false);
            expect(showToast).toHaveBeenCalledWith(
                "Could not save offline — planet frame unavailable.",
                "error"
            );
        });
    });

    // ── 4. Time Travel / Restore Commit ─────────────────────────────────────
    describe("Time Travel & Restore Commit", () => {
        test("keeps current blocks when saving before time travel fails", async () => {
            localStorage.setItem("mbGitRepoName", "my-repo");
            jest.spyOn(gitDropdown, "_hasUnsavedChanges").mockReturnValue(true);
            let saveFirst;
            jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation(onSave => {
                saveFirst = onSave;
            });
            jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(false);
            const restore = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();

            await gitDropdown._confirmTimeTravel({ sha: "old-sha" }, "Old moment");
            await saveFirst();

            expect(restore).not.toHaveBeenCalled();
        });

        test("restores after saving before time travel succeeds", async () => {
            localStorage.setItem("mbGitRepoName", "my-repo");
            jest.spyOn(gitDropdown, "_hasUnsavedChanges").mockReturnValue(true);
            let saveFirst;
            jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation(onSave => {
                saveFirst = onSave;
            });
            jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(true);
            const restore = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();
            const target = { sha: "old-sha" };

            await gitDropdown._confirmTimeTravel(target, "Old moment");
            await saveFirst();

            expect(restore).toHaveBeenCalledWith(target, "Old moment", {
                expectedHash: gitDropdown._currentWorkspaceHash(),
                projectId: undefined,
                repoName: "my-repo"
            });
        });

        test("_promptUnsavedGuard binds discard to shown hash and re-prompts after workspace change", async () => {
            const shownData = JSON.stringify([[0, "start", 0, 0, [null, null]]]);
            const mergedData = JSON.stringify([
                [0, "start", 0, 0, [null, null]],
                [1, "forward", 0, 0, [null, null]]
            ]);
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                projectId: "proj-a",
                repoName: "repo-a",
                hashedKey: "key-a"
            }));
            mockActivity.prepareExport.mockReturnValue(shownData);

            let onDiscard;
            const guardSpy = jest
                .spyOn(gitDropdown, "_showUnsavedGuard")
                .mockImplementation((_onSave, discardFn) => {
                    onDiscard = discardFn;
                });
            let loading = true;
            let onIdle;
            mockActivity.blocks.isLoading = jest.fn(() => loading);
            mockActivity.blocks.runAfterLoad = jest.fn(cb => {
                onIdle = cb;
            });

            gitDropdown._promptUnsavedGuard(
                {
                    sha: "old-sha",
                    message: "Old moment",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                },
                "Old moment"
            );

            mockActivity.prepareExport.mockReturnValue(mergedData);
            await onDiscard();
            loading = false;
            onIdle();

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(guardSpy).toHaveBeenCalledTimes(2);
        });

        test("_clearChanges binds discard to shown hash and captured project", async () => {
            const shownData = JSON.stringify([[0, "start", 0, 0, [null, null]]]);
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                projectId: "proj-a",
                repoName: "repo-a",
                hashedKey: "key-a"
            }));
            mockActivity.prepareExport.mockReturnValue(shownData);
            const widget = document.createElement("div");
            jest.spyOn(gitDropdown, "_buildSystemDialog").mockReturnValue({
                frame: document.createElement("div"),
                widget,
                cleanup: jest.fn()
            });
            jest.spyOn(gitDropdown, "_centerFrame").mockImplementation(() => {});
            const restore = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();
            const target = { sha: "old-sha" };

            await gitDropdown._clearChanges(target, "Old moment");
            widget.querySelector(".git-guard-discard-btn").click();
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(restore).toHaveBeenCalledWith(target, "Old moment", {
                expectedHash: gitDropdown._dirtyCheckHash(shownData),
                projectId: "proj-a",
                repoName: "repo-a"
            });
        });

        test("_promptUnsavedGuard captures project before commit and aborts restore after project switch", async () => {
            const projectA = {
                projectId: "proj-a",
                repoName: "repo-a",
                hashedKey: "key-a"
            };
            const projectB = {
                projectId: "proj-b",
                repoName: "repo-b",
                hashedKey: "key-b"
            };
            let activeProject = projectA;
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => activeProject);
            localStorage.setItem("mbGitLastSavedHash:proj-a", "v2:saved-a");
            localStorage.setItem("mbGitLastSavedHash:proj-b", "v2:saved-b");

            let saveFirst;
            jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation(onSave => {
                saveFirst = onSave;
            });
            const commitSpy = jest.spyOn(gitDropdown, "_doCommit").mockImplementation(async () => {
                activeProject = projectB;
                return true;
            });
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});

            gitDropdown._promptUnsavedGuard(
                {
                    sha: "sha-from-a",
                    message: "Moment A",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                },
                "Moment A"
            );
            await saveFirst();

            expect(commitSpy).toHaveBeenCalledWith(
                "repo-a",
                "key-a",
                expect.any(String),
                expect.objectContaining({
                    projectId: "proj-a",
                    exported: mockActivity.prepareExport()
                })
            );
            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(localStorage.getItem("mbGitCurrentSha:proj-b")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentDraftId:proj-b")).toBeNull();
            expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "error");
        });

        test("_clearChanges captures project before commit, uses its baseline, and aborts restore after project switch", async () => {
            const projectA = {
                projectId: "proj-a",
                repoName: "repo-a",
                hashedKey: "key-a"
            };
            const projectB = {
                projectId: "proj-b",
                repoName: "repo-b",
                hashedKey: "key-b"
            };
            let activeProject = projectA;
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => activeProject);
            localStorage.setItem("mbGitLastSavedHash:proj-a", "v2:saved-a");
            localStorage.setItem("mbGitLastSavedHash:proj-b", "v2:saved-b");

            const widget = document.createElement("div");
            jest.spyOn(gitDropdown, "_buildSystemDialog").mockReturnValue({
                frame: document.createElement("div"),
                widget,
                cleanup: jest.fn()
            });
            jest.spyOn(gitDropdown, "_centerFrame").mockImplementation(() => {});
            const commitSpy = jest.spyOn(gitDropdown, "_doCommit").mockImplementation(async () => {
                activeProject = projectB;
                return true;
            });
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const target = {
                sha: "sha-from-a",
                draftId: "draft-a",
                message: "Moment A",
                projectData: [[0, "start", 0, 0, [null, null]]]
            };

            await gitDropdown._clearChanges(target, "Moment A");
            widget.querySelector(".confirm-button").click();
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(commitSpy).toHaveBeenCalledWith(
                "repo-a",
                "key-a",
                expect.any(String),
                expect.objectContaining({
                    projectId: "proj-a",
                    exported: mockActivity.prepareExport()
                })
            );
            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(localStorage.getItem("mbGitCurrentSha:proj-b")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentDraftId:proj-b")).toBeNull();
            expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "error");
        });

        test("_promptUnsavedGuard uses the submitted snapshot hash for the captured project", async () => {
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                projectId: "proj-a",
                repoName: "repo-a",
                hashedKey: "key-a"
            }));
            localStorage.setItem("mbGitLastSavedHash:proj-a", "v2:saved-a");
            localStorage.setItem("mbGitLastSavedHash", "v2:global");

            let saveFirst;
            jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation(onSave => {
                saveFirst = onSave;
            });
            jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(true);
            const restore = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();
            const target = { sha: "old-sha" };

            gitDropdown._promptUnsavedGuard(target, "Old moment");
            await saveFirst();

            expect(restore).toHaveBeenCalledWith(target, "Old moment", {
                expectedHash: gitDropdown._currentWorkspaceHash(),
                projectId: "proj-a",
                repoName: "repo-a"
            });
        });

        test("_clearChanges waits without opening dialog while blocks are loading", async () => {
            mockActivity.blocks.isLoading = jest.fn(() => true);
            const dialogSpy = jest.spyOn(gitDropdown, "_buildSystemDialog");
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});

            await gitDropdown._clearChanges({ sha: "old-sha" }, "Old moment");

            expect(dialogSpy).not.toHaveBeenCalled();
            expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "info");
        });

        test("_promptUnsavedGuard aborts before _doCommit if project switches or loading starts during prompt", async () => {
            const projectA = { projectId: "proj-a", repoName: "repo-a", hashedKey: "key-a" };
            const projectB = { projectId: "proj-b", repoName: "repo-b", hashedKey: "key-b" };
            let activeProject = projectA;
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => activeProject);
            const commitSpy = jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(true);
            const restoreSpy = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const originalPrompt = window.MBDialog.prompt;
            let saveFirst;
            jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation(onSave => {
                saveFirst = onSave;
            });

            window.MBDialog.prompt = jest.fn(async () => {
                activeProject = projectB;
                return "msg";
            });
            try {
                gitDropdown._promptUnsavedGuard({ sha: "old-sha" }, "Old moment");
                await saveFirst();
                expect(commitSpy).not.toHaveBeenCalled();
                expect(restoreSpy).not.toHaveBeenCalled();
                expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "error");

                activeProject = projectA;
                toastSpy.mockClear();
                mockActivity.blocks.isLoading = jest.fn(() => false);
                window.MBDialog.prompt = jest.fn(async () => {
                    mockActivity.blocks.isLoading = jest.fn(() => true);
                    return "msg";
                });
                gitDropdown._promptUnsavedGuard({ sha: "old-sha" }, "Old moment");
                await saveFirst();
                expect(commitSpy).not.toHaveBeenCalled();
                expect(restoreSpy).not.toHaveBeenCalled();
                expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "info");
            } finally {
                window.MBDialog.prompt = originalPrompt;
            }
        });

        test("_clearChanges aborts before _doCommit if project switches or loading starts during prompt", async () => {
            const projectA = { projectId: "proj-a", repoName: "repo-a", hashedKey: "key-a" };
            const projectB = { projectId: "proj-b", repoName: "repo-b", hashedKey: "key-b" };
            let activeProject = projectA;
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => activeProject);
            const commitSpy = jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(true);
            const restoreSpy = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const originalPrompt = window.MBDialog.prompt;

            const openDialog = async () => {
                const widget = document.createElement("div");
                jest.spyOn(gitDropdown, "_buildSystemDialog").mockReturnValue({
                    frame: document.createElement("div"),
                    widget,
                    cleanup: jest.fn()
                });
                jest.spyOn(gitDropdown, "_centerFrame").mockImplementation(() => {});
                await gitDropdown._clearChanges({ sha: "old-sha" }, "Old moment");
                widget.querySelector(".confirm-button").click();
                await new Promise(resolve => setTimeout(resolve, 0));
            };

            try {
                window.MBDialog.prompt = jest.fn(async () => {
                    activeProject = projectB;
                    return "msg";
                });
                await openDialog();
                expect(commitSpy).not.toHaveBeenCalled();
                expect(restoreSpy).not.toHaveBeenCalled();
                expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "error");

                activeProject = projectA;
                toastSpy.mockClear();
                mockActivity.blocks.isLoading = jest.fn(() => false);
                window.MBDialog.prompt = jest.fn(async () => {
                    mockActivity.blocks.isLoading = jest.fn(() => true);
                    return "msg";
                });
                await openDialog();
                expect(commitSpy).not.toHaveBeenCalled();
                expect(restoreSpy).not.toHaveBeenCalled();
                expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "info");
            } finally {
                window.MBDialog.prompt = originalPrompt;
            }
        });

        test("uses the submitted snapshot hash before Planet has a project ID", async () => {
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => null);
            localStorage.setItem("mbGitRepoName", "my-repo");
            localStorage.setItem("mbGitCurrentProjectId", "offline-proj");
            localStorage.setItem("mbGitLastSavedHash:offline-proj", "v2:offline-hash");
            localStorage.setItem("mbGitLastSavedHash", "v2:unscoped-hash");

            let saveFirst;
            jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation(onSave => {
                saveFirst = onSave;
            });
            jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(true);
            const restore = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();
            const target = { sha: "old-sha" };

            gitDropdown._promptUnsavedGuard(target, "Old moment");
            await saveFirst();
            expect(restore).toHaveBeenLastCalledWith(target, "Old moment", {
                expectedHash: gitDropdown._currentWorkspaceHash(),
                projectId: undefined,
                repoName: "my-repo"
            });

            localStorage.removeItem("mbGitLastSavedHash:offline-proj");
            gitDropdown._promptUnsavedGuard(target, "Old moment");
            await saveFirst();
            expect(restore).toHaveBeenLastCalledWith(target, "Old moment", {
                expectedHash: gitDropdown._currentWorkspaceHash(),
                projectId: undefined,
                repoName: "my-repo"
            });

            const widget = document.createElement("div");
            jest.spyOn(gitDropdown, "_buildSystemDialog").mockReturnValue({
                frame: document.createElement("div"),
                widget,
                cleanup: jest.fn()
            });
            jest.spyOn(gitDropdown, "_centerFrame").mockImplementation(() => {});
            await gitDropdown._clearChanges(target, "Old moment");
            widget.querySelector(".confirm-button").click();
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(restore).toHaveBeenLastCalledWith(target, "Old moment", {
                expectedHash: gitDropdown._currentWorkspaceHash(),
                projectId: undefined,
                repoName: "my-repo"
            });
        });

        test("_startRestoreLoad ignores tokenless pubsub events when loadToken is non-null", async () => {
            const origPubsub = global.pubsub;
            const listeners = {};
            global.pubsub = {
                on: jest.fn((ev, fn) => {
                    listeners[ev] = listeners[ev] || [];
                    listeners[ev].push(fn);
                }),
                off: jest.fn((ev, fn) => {
                    listeners[ev] = (listeners[ev] || []).filter(item => item !== fn);
                }),
                emit: (ev, payload) => {
                    for (const fn of [...(listeners[ev] || [])]) {
                        fn(payload);
                    }
                }
            };
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            mockActivity.blocks.loadNewBlocks = jest.fn(() => 42);
            try {
                await gitDropdown._restoreCommit({
                    sha: "target-token-strict",
                    message: "Strict",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });

                global.pubsub.emit("finishedLoading", {});
                global.pubsub.emit("loadFailed", { error: new Error("unrelated") });
                expect(localStorage.getItem("mbGitCurrentSha")).toBeNull();
                expect(toastSpy).not.toHaveBeenCalledWith(expect.any(String), "success");
                expect(toastSpy).not.toHaveBeenCalledWith(expect.any(String), "error");

                global.pubsub.emit("finishedLoading", { token: 42 });
                expect(localStorage.getItem("mbGitCurrentSha")).toBe("target-token-strict");
                expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "success");
            } finally {
                global.pubsub = origPubsub;
            }
        });

        test("does not substitute current project when captured projectId is undefined", async () => {
            const projectB = { projectId: "proj-b", repoName: "repo-b", hashedKey: "key-b" };
            let activeProject = null;
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => activeProject);
            localStorage.setItem("mbGitRepoName", "repo-a");
            localStorage.setItem("mbGitHashedKey", "key-a");

            let saveFirst;
            jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation(onSave => {
                saveFirst = onSave;
            });
            jest.spyOn(gitDropdown, "_doCommit").mockImplementation(async () => {
                activeProject = projectB;
                return true;
            });
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});

            gitDropdown._promptUnsavedGuard(
                {
                    sha: "sha-from-a",
                    message: "Moment A",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                },
                "Moment A"
            );
            await saveFirst();

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(localStorage.getItem("mbGitCurrentSha:proj-b")).toBeNull();
            expect(localStorage.getItem("mbGitLastSavedHash:proj-b")).toBeNull();
            expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "error");
        });

        test("_restoreCommit evaluates projectId at call time only when omitted", async () => {
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                projectId: "proj-open",
                repoName: "repo-open",
                hashedKey: "key-open"
            }));
            const target = {
                sha: "sha-open",
                message: "Open",
                projectData: [[0, "start", 0, 0, [null, null]]]
            };

            await gitDropdown._restoreCommit(target, "Open", { expectedHash: "" });
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(localStorage.getItem("mbGitCurrentSha:proj-open")).toBe("sha-open");

            mockActivity.blocks.loadNewBlocks.mockClear();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            await gitDropdown._restoreCommit(target, "Open", {
                expectedHash: "",
                projectId: undefined
            });
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(toastSpy).toHaveBeenCalledWith(expect.any(String), "error");
        });

        test("keeps current blocks when saving before undo fails", async () => {
            localStorage.setItem("mbGitRepoName", "my-repo");
            const widget = document.createElement("div");
            jest.spyOn(gitDropdown, "_buildSystemDialog").mockReturnValue({
                frame: document.createElement("div"),
                widget,
                cleanup: jest.fn()
            });
            jest.spyOn(gitDropdown, "_centerFrame").mockImplementation(() => {});
            jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(false);
            const restore = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();

            await gitDropdown._clearChanges({ sha: "old-sha" }, "Old moment");
            widget.querySelector(".confirm-button").click();
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(restore).not.toHaveBeenCalled();
        });

        test.each([".confirm-button", ".git-guard-discard-btn"])(
            "undo ignores %s when another project opened during the dialog",
            async selector => {
                const project = { projectId: "p1", repoName: "first" };
                jest.spyOn(gitDropdown, "_getProjectGitData").mockReturnValue(project);
                const commit = jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(true);
                const projectData = [[0, "start", 0, 0, [null, null]]];
                await gitDropdown._clearChanges({ projectData }, "old");
                project.projectId = "p2";
                document.querySelector(".mb-system-dialog " + selector).click();
                await new Promise(resolve => setTimeout(resolve, 0));
                expect(commit).not.toHaveBeenCalled();
                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            }
        );

        test.each(["history", "project switch"])(
            "keeps edits made during %s before restore",
            async phase => {
                let exported = '[["saved"]]';
                jest.spyOn(mockActivity, "prepareExport").mockImplementation(() => exported);
                let projectId = "p1";
                jest.spyOn(gitDropdown, "_getProjectGitData").mockImplementation(() => ({
                    projectId
                }));
                const guard = jest
                    .spyOn(gitDropdown, "_showUnsavedGuard")
                    .mockImplementation(() => {});
                const expectedHash = gitDropdown._currentWorkspaceHash();
                const projectData = [[0, "start", 0, 0, [null, null]]];
                const target = { sha: "old", projectData };
                delete target.projectData;
                global.fetch.mockImplementation(async () => {
                    if (phase === "history") exported = '[["later edits"]]';
                    else projectId = "p2";
                    return { ok: true, json: async () => projectData };
                });
                await gitDropdown._restoreCommit(target, "old", { expectedHash, projectId: "p1" });
                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
                if (phase !== "project switch") expect(guard).toHaveBeenCalledTimes(1);
                else expect(guard).not.toHaveBeenCalled();
            }
        );

        test.each(["save", "discard"])(
            "keeps the guard bound to its opening project when choosing %s",
            async choice => {
                let projectId = "p1";
                jest.spyOn(gitDropdown, "_getProjectGitData").mockImplementation(() => ({
                    projectId
                }));
                jest.spyOn(gitDropdown, "_hasUnsavedChanges").mockReturnValue(true);
                let actions;
                jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation((...callbacks) => {
                    actions = callbacks;
                });
                const projectData = [[0, "start", 0, 0, [null, null]]];
                await gitDropdown._confirmTimeTravel({ projectData }, "old");
                projectId = "p2";
                await actions[choice === "save" ? 0 : 1]();
                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            }
        );

        test.each(["save", "discard"])(
            "keeps the original project when %s is selected after switching projects",
            async choice => {
                let projectId = "p1";
                let exported = '[["original"]]';
                jest.spyOn(gitDropdown, "_getProjectGitData").mockImplementation(() => ({
                    projectId
                }));
                jest.spyOn(mockActivity, "prepareExport").mockImplementation(() => exported);
                const snapshot = { expectedHash: gitDropdown._currentWorkspaceHash(), projectId };
                exported = '[["new edits"]]';
                let actions;
                jest.spyOn(gitDropdown, "_showUnsavedGuard").mockImplementation((...callbacks) => {
                    actions = callbacks;
                });
                const commit = jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue(true);
                await gitDropdown._restoreCommit(
                    { projectData: [[0, "start", 0, 0, [null, null]]], sha: "old" },
                    "old",
                    snapshot
                );
                projectId = "p2";
                await actions[choice === "save" ? 0 : 1]();
                expect(commit).not.toHaveBeenCalled();
                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            }
        );

        test("_restoreCommit loads project blocks into workspace", async () => {
            const projectData = [[0, "start", 0, 0, [null, null]]];

            await gitDropdown._restoreCommit({
                sha: "target-sha-123",
                message: "Moment 1",
                projectData
            });

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(projectData);
            expect(localStorage.getItem("mbGitCurrentSha")).toBe("target-sha-123");
        });

        test("_restoreCommit loads project blocks from a JSON string", async () => {
            const projectData = [[0, "start", 0, 0, [null, null]]];

            await gitDropdown._restoreCommit({
                sha: "target-sha-json",
                message: "Moment JSON",
                projectData: JSON.stringify(projectData)
            });

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(projectData);
            expect(localStorage.getItem("mbGitCurrentSha")).toBe("target-sha-json");
        });

        test("_restoreCommit waits for its load token before recording state and toast", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            try {
                const projectData = [[0, "start", 0, 0, [null, null]]];
                let loading = false;
                mockActivity.blocks.isLoading = jest.fn(() => loading);
                mockActivity.blocks.loadNewBlocks = jest.fn(() => {
                    loading = true;
                    return 7;
                });
                mockActivity.prepareExport.mockReturnValue("partial-workspace");

                await gitDropdown._restoreCommit({
                    sha: "target-sha-async",
                    message: "Moment Async",
                    projectData
                });

                expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(projectData);
                expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();
                expect(localStorage.getItem("mbGitCurrentSha")).toBeNull();
                expect(toastSpy).not.toHaveBeenCalledWith(
                    expect.stringContaining("Traveled back to:"),
                    "success"
                );

                // Unrelated earlier load token must be ignored.
                global.pubsub.emit("finishedLoading", { token: 6 });
                expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();
                expect(localStorage.getItem("mbGitCurrentSha")).toBeNull();

                // Restore token finishes while _loadInProgress is still true before a queued merge.
                mockActivity.prepareExport.mockReturnValue("restored-workspace");
                global.pubsub.emit("finishedLoading", { token: 7 });

                expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                    "v2:" + gitDropdown._simpleHash("restored-workspace")
                );
                expect(localStorage.getItem("mbGitCurrentSha")).toBe("target-sha-async");
                expect(toastSpy).toHaveBeenCalledWith(
                    'Traveled back to: "Moment Async" ✔',
                    "success"
                );

                // A queued merge finishes afterwards and must remain detected as unsaved changes.
                mockActivity.blocks.isLoading = jest.fn(() => false);
                mockActivity.prepareExport.mockReturnValue("restored-plus-merged");
                global.pubsub.emit("finishedLoading", { token: 8 });
                expect(gitDropdown._hasUnsavedChanges()).toBe(true);
            } finally {
                global.pubsub = savedPubsub;
            }
        });

        test("_restoreCommit leaves baseline and active marker untouched on loadFailed", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            try {
                localStorage.setItem("mbGitCurrentSha", "previous-sha");
                localStorage.setItem("mbGitLastSavedHash", "v2:previous-hash");
                mockActivity.blocks.loadNewBlocks = jest.fn(() => 12);

                await gitDropdown._restoreCommit({
                    sha: "broken-sha",
                    message: "Broken Moment",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });

                global.pubsub.emit("loadFailed", { token: 12, error: new Error("chunk boom") });

                expect(localStorage.getItem("mbGitCurrentSha")).toBe("previous-sha");
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe("v2:previous-hash");
                expect(toastSpy).not.toHaveBeenCalledWith(
                    expect.stringContaining("Traveled back to:"),
                    "success"
                );
                expect(toastSpy).toHaveBeenCalledWith(
                    "Could not travel back to that version. Try again.",
                    "error"
                );
                expect(errorSpy).toHaveBeenCalled();
            } finally {
                errorSpy.mockRestore();
                global.pubsub = savedPubsub;
            }
        });

        test("_restoreCommit ignores completion of a superseded restore", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            try {
                let nextToken = 20;
                mockActivity.blocks.loadNewBlocks = jest.fn(() => ++nextToken);
                mockActivity.prepareExport.mockReturnValue("first-workspace");

                await gitDropdown._restoreCommit({
                    sha: "first-sha",
                    message: "First",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });
                await gitDropdown._restoreCommit({
                    sha: "second-sha",
                    message: "Second",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });

                global.pubsub.emit("finishedLoading", { token: 21 });
                expect(localStorage.getItem("mbGitCurrentSha")).toBeNull();
                expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();

                mockActivity.prepareExport.mockReturnValue("second-workspace");
                global.pubsub.emit("finishedLoading", { token: 22 });
                expect(localStorage.getItem("mbGitCurrentSha")).toBe("second-sha");
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                    "v2:" + gitDropdown._simpleHash("second-workspace")
                );
                expect(toastSpy).toHaveBeenCalledWith('Traveled back to: "Second" ✔', "success");
            } finally {
                global.pubsub = savedPubsub;
            }
        });

        test("_restoreCommit records baseline and cleans up on synchronous finishedLoading", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const offSpy = jest.spyOn(global.pubsub, "off");
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            try {
                mockActivity.prepareExport.mockReturnValue("empty-restored");
                mockActivity.blocks.loadNewBlocks = jest.fn(() => {
                    global.pubsub.emit("finishedLoading", { token: 41 });
                    return 41;
                });

                await gitDropdown._restoreCommit({
                    sha: "sync-ok-sha",
                    message: "Sync OK",
                    projectData: []
                });

                expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                    "v2:" + gitDropdown._simpleHash("empty-restored")
                );
                expect(localStorage.getItem("mbGitCurrentSha")).toBe("sync-ok-sha");
                expect(toastSpy).toHaveBeenCalledWith('Traveled back to: "Sync OK" ✔', "success");
                expect(offSpy).toHaveBeenCalledWith("finishedLoading", expect.any(Function));
                expect(offSpy).toHaveBeenCalledWith("loadFailed", expect.any(Function));
            } finally {
                global.pubsub = savedPubsub;
            }
        });

        test("_restoreCommit keeps state and shows error on synchronous loadFailed", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const offSpy = jest.spyOn(global.pubsub, "off");
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            try {
                localStorage.setItem("mbGitCurrentSha", "prev-sha");
                localStorage.setItem("mbGitLastSavedHash", "v2:prev-hash");
                mockActivity.blocks.loadNewBlocks = jest.fn(() => {
                    global.pubsub.emit("loadFailed", { token: 42, error: new Error("sync fail") });
                    return 42;
                });

                await gitDropdown._restoreCommit({
                    sha: "sync-fail-sha",
                    message: "Sync Fail",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });

                expect(localStorage.getItem("mbGitCurrentSha")).toBe("prev-sha");
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe("v2:prev-hash");
                expect(toastSpy).not.toHaveBeenCalledWith(
                    expect.stringContaining("Traveled back to:"),
                    "success"
                );
                expect(toastSpy).toHaveBeenCalledWith(
                    "Could not travel back to that version. Try again.",
                    "error"
                );
                expect(offSpy).toHaveBeenCalledWith("finishedLoading", expect.any(Function));
                expect(offSpy).toHaveBeenCalledWith("loadFailed", expect.any(Function));
            } finally {
                errorSpy.mockRestore();
                global.pubsub = savedPubsub;
            }
        });

        test("_restoreCommit cleans up listeners and reports error on synchronous throw", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const offSpy = jest.spyOn(global.pubsub, "off");
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            try {
                localStorage.setItem("mbGitCurrentSha", "keep-sha");
                localStorage.setItem("mbGitLastSavedHash", "v2:keep-hash");
                mockActivity.blocks.loadNewBlocks = jest.fn(() => {
                    throw new Error("throw boom");
                });

                await gitDropdown._restoreCommit({
                    sha: "throw-sha",
                    message: "Throw",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });

                expect(localStorage.getItem("mbGitCurrentSha")).toBe("keep-sha");
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe("v2:keep-hash");
                expect(toastSpy).toHaveBeenCalledWith(
                    "Could not travel back to that version. Try again.",
                    "error"
                );
                expect(offSpy).toHaveBeenCalledWith("finishedLoading", expect.any(Function));
                expect(offSpy).toHaveBeenCalledWith("loadFailed", expect.any(Function));
            } finally {
                errorSpy.mockRestore();
                global.pubsub = savedPubsub;
            }
        });

        test("_restoreCommit waits until loader is idle before clearing workspace", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            try {
                let loading = false;
                let nextToken = 50;
                const queuedIdleCallbacks = [];
                mockActivity.blocks.isLoading = jest.fn(() => loading);
                mockActivity.blocks.runAfterLoad = jest.fn(cb => {
                    queuedIdleCallbacks.push(cb);
                });
                mockActivity.blocks.loadNewBlocks = jest.fn(() => {
                    loading = true;
                    return ++nextToken;
                });

                await gitDropdown._restoreCommit({
                    sha: "sha-a",
                    message: "Moment A",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });
                expect(mockActivity.sendAllToTrash).toHaveBeenCalledTimes(1);

                // Restore B arrives while A is still loading — must wait instead of clearing A.
                await gitDropdown._restoreCommit({
                    sha: "sha-b",
                    message: "Moment B",
                    projectData: [[0, "forward", 0, 0, [null, null]]]
                });
                expect(mockActivity.sendAllToTrash).toHaveBeenCalledTimes(1);
                expect(queuedIdleCallbacks).toHaveLength(1);

                // A finishes cleanly before B takes ownership.
                mockActivity.prepareExport.mockReturnValue("workspace-a");
                global.pubsub.emit("finishedLoading", { token: 51 });
                expect(localStorage.getItem("mbGitCurrentSha")).toBe("sha-a");
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                    "v2:" + gitDropdown._simpleHash("workspace-a")
                );

                // Loader becomes idle and starts B cleanly.
                loading = false;
                queuedIdleCallbacks.shift()();
                expect(mockActivity.sendAllToTrash).toHaveBeenCalledTimes(2);
                mockActivity.prepareExport.mockReturnValue("workspace-b");
                global.pubsub.emit("finishedLoading", { token: 52 });
                expect(localStorage.getItem("mbGitCurrentSha")).toBe("sha-b");
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                    "v2:" + gitDropdown._simpleHash("workspace-b")
                );
                expect(toastSpy).toHaveBeenCalledWith('Traveled back to: "Moment B" ✔', "success");
            } finally {
                global.pubsub = savedPubsub;
            }
        });

        test("failed preflight validation does not cancel an active restore", async () => {
            const { PubSub } = require("../pubsub");
            const savedPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            try {
                let loading = false;
                mockActivity.blocks.isLoading = jest.fn(() => loading);
                mockActivity.blocks.loadNewBlocks = jest.fn(() => {
                    loading = true;
                    return 60;
                });
                mockActivity.prepareExport.mockReturnValue("workspace-active");

                await gitDropdown._restoreCommit({
                    sha: "active-sha",
                    message: "Active",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });

                // Invalid replacement fails preflight without owning the active load.
                await gitDropdown._restoreCommit({
                    sha: "invalid-sha",
                    message: "Invalid",
                    projectData: "{bad json"
                });

                expect(toastSpy).toHaveBeenCalledWith(
                    "Could not travel back to that version. Try again.",
                    "error"
                );

                global.pubsub.emit("finishedLoading", { token: 60 });
                expect(localStorage.getItem("mbGitCurrentSha")).toBe("active-sha");
                expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                    "v2:" + gitDropdown._simpleHash("workspace-active")
                );
                expect(toastSpy).toHaveBeenCalledWith('Traveled back to: "Active" ✔', "success");
            } finally {
                errorSpy.mockRestore();
                global.pubsub = savedPubsub;
            }
        });

        test("_confirmTimeTravel notifies and returns while blocks are loading", async () => {
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            const restoreSpy = jest.spyOn(gitDropdown, "_restoreCommit").mockResolvedValue();
            const guardSpy = jest.spyOn(gitDropdown, "_showUnsavedGuard");
            mockActivity.blocks.isLoading = jest.fn(() => true);

            await gitDropdown._confirmTimeTravel({ sha: "target-sha" }, "Target");

            expect(restoreSpy).not.toHaveBeenCalled();
            expect(guardSpy).not.toHaveBeenCalled();
            expect(toastSpy).toHaveBeenCalledWith(
                "Please wait for the project to finish loading…",
                "info"
            );
        });

        test("_doCommit records the acknowledged snapshot hash even while loading", async () => {
            useSaveQueue();
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            const snapshot = [[0, "start", 0, 0, [null, null]]];
            const merged = [
                [0, "start", 0, 0, [null, null]],
                [1, "forward", 0, 0, [null, null]]
            ];
            let loading = false;
            mockActivity.blocks.isLoading = jest.fn(() => loading);
            mockActivity.prepareExport.mockReturnValue(JSON.stringify(snapshot));
            global.fetch.mockImplementationOnce(async () => {
                // Another load/merge starts before PUT /edit resolves.
                loading = true;
                mockActivity.prepareExport.mockReturnValue(JSON.stringify(merged));
                return { ok: true, status: 200, json: () => Promise.resolve({ success: true }) };
            });

            const saved = await gitDropdown._doCommit("my-repo", "my-key", "Saved snapshot");

            expect(saved).toBe(true);
            expect(localStorage.getItem("mbGitLastSavedHash:p1")).toBe(
                gitDropdown._dirtyCheckHash(JSON.stringify(snapshot))
            );

            loading = false;
            expect(gitDropdown._hasUnsavedChanges()).toBe(true);
        });

        test("_restoreCommit notifies instead of mixing workspace when loading without runAfterLoad", async () => {
            const toastSpy = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
            mockActivity.blocks.isLoading = jest.fn(() => true);
            delete mockActivity.blocks.runAfterLoad;

            await gitDropdown._restoreCommit({
                sha: "busy-sha",
                message: "Busy",
                projectData: [[0, "start", 0, 0, [null, null]]]
            });

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(toastSpy).toHaveBeenCalledWith(
                "Please wait for the project to finish loading…",
                "info"
            );
        });

        test("_dirtyCheckHash leaves non-start/drum and invalid block entries unchanged", () => {
            const mixed = JSON.stringify([
                [0, "forward", 10, 20, [null, null, null]],
                [1, ["number", { value: 42 }], 30, 40, [0]],
                "invalid-row",
                [2, ["start", ["not-an-object"]], 0, 0, [null]]
            ]);

            expect(gitDropdown._dirtyCheckHash(mixed)).toBe("v2:" + gitDropdown._simpleHash(mixed));
        });

        test("deferred _restoreCommit re-prompts instead of clearing when workspace changed", async () => {
            const guardSpy = jest
                .spyOn(gitDropdown, "_showUnsavedGuard")
                .mockImplementation(() => {});
            let loading = true;
            let onIdle;
            mockActivity.blocks.isLoading = jest.fn(() => loading);
            mockActivity.blocks.runAfterLoad = jest.fn(cb => {
                onIdle = cb;
            });
            const originalData = JSON.stringify([[0, "start", 0, 0, [null, null]]]);
            const mergedData = JSON.stringify([
                [0, "start", 0, 0, [null, null]],
                [1, "forward", 0, 0, [null, null]]
            ]);
            mockActivity.prepareExport.mockReturnValue(mergedData);

            await gitDropdown._restoreCommit(
                {
                    sha: "target-sha",
                    message: "Target",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                },
                "Target",
                { expectedHash: gitDropdown._dirtyCheckHash(originalData) }
            );

            loading = false;
            onIdle();

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(guardSpy).toHaveBeenCalledTimes(1);
        });

        test("deferred _restoreCommit re-checks loader state asynchronously after failure", async () => {
            jest.useFakeTimers();
            try {
                let loading = true;
                const registered = [];
                mockActivity.blocks.isLoading = jest.fn(() => loading);
                mockActivity.blocks.runAfterLoad = jest.fn((onOk, onFail) => {
                    registered.push({ onOk, onFail });
                });

                await gitDropdown._restoreCommit({
                    sha: "deferred-sha",
                    message: "Deferred",
                    projectData: [[0, "start", 0, 0, [null, null]]]
                });

                expect(registered).toHaveLength(1);
                // Failure callback must defer instead of starting synchronously.
                registered[0].onFail(new Error("active load failed"));
                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();

                // A queued load starts before the timer runs, so startOrPrompt re-registers.
                jest.advanceTimersByTime(0);
                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(registered).toHaveLength(2);

                // Once the queued load finishes and loader is idle, the restore proceeds.
                loading = false;
                mockActivity.blocks.loadNewBlocks = jest.fn(() => 99);
                registered[1].onOk();
                expect(mockActivity.sendAllToTrash).toHaveBeenCalledTimes(1);
                expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            } finally {
                jest.useRealTimers();
            }
        });

        test("_doCommit does not write baseline to another project when started without projectId", async () => {
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => null);
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockImplementationOnce(async () => {
                mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                    projectId: "other-proj",
                    repoName: "other-repo"
                }));
                return { ok: true, status: 200, json: () => Promise.resolve({ success: true }) };
            });

            await gitDropdown._doCommit("standalone-repo", "key", "Online without projectId");

            expect(localStorage.getItem("mbGitLastSavedHash:other-proj")).toBeNull();
            expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();

            // Offline path behaves the same way.
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => null);
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            jest.spyOn(gitDropdown, "_waitForMessage").mockImplementationOnce(async () => {
                mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                    projectId: "other-proj",
                    repoName: "other-repo"
                }));
                return { success: true };
            });

            await gitDropdown._doCommit("standalone-repo", "key", "Offline without projectId");

            expect(localStorage.getItem("mbGitLastSavedHash:other-proj")).toBeNull();
            expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();
        });

        test("_saveOfflineDraft records baseline under mbGitCurrentProjectId before Planet is ready", async () => {
            const snapshot = [[0, "start", 0, 0, [null, null]]];
            localStorage.setItem("mbGitCurrentProjectId", "p1");
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => null);
            mockActivity.prepareExport.mockReturnValue(JSON.stringify(snapshot));
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            jest.spyOn(gitDropdown, "_waitForMessage").mockImplementationOnce(async () => {
                mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                    projectId: "p1",
                    repoName: "repo-p1"
                }));
                return { success: true };
            });

            await gitDropdown._doCommit("repo-p1", "key", "Offline before Planet ready");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_OFFLINE_COMMIT", projectId: "p1" }),
                window.location.origin
            );
            expect(localStorage.getItem("mbGitLastSavedHash:p1")).toBe(
                gitDropdown._dirtyCheckHash(JSON.stringify(snapshot))
            );
        });

        test("_doCreate records the submitted snapshot hash when loading starts mid-request", async () => {
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            const snapshot = [[0, "start", 0, 0, [null, null]]];
            const merged = [
                [0, "start", 0, 0, [null, null]],
                [1, "forward", 0, 0, [null, null]]
            ];
            let loading = false;
            mockActivity.blocks.isLoading = jest.fn(() => loading);
            mockActivity.blocks.runAfterLoad = jest.fn();
            mockActivity.prepareExport.mockReturnValue(JSON.stringify(snapshot));
            global.fetch.mockImplementationOnce(async () => {
                loading = true;
                mockActivity.prepareExport.mockReturnValue(JSON.stringify(merged));
                return {
                    ok: true,
                    status: 201,
                    json: () =>
                        Promise.resolve({
                            success: true,
                            repository: "created-track",
                            key: "secret-key"
                        })
                };
            });

            await gitDropdown._doCreate("created-track", "Created Track", "desc");

            expect(mockActivity.blocks.runAfterLoad).not.toHaveBeenCalled();
            expect(localStorage.getItem("mbGitLastSavedHash")).toBe(
                gitDropdown._dirtyCheckHash(JSON.stringify(snapshot))
            );
            loading = false;
            expect(gitDropdown._hasUnsavedChanges()).toBe(true);
        });

        test("onSaveLocally defers via runAfterLoad while blocks are still loading", () => {
            let onLoadComplete;
            let projectId = "proj-a";
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                projectId,
                repoName: "repo-a"
            }));
            localStorage.setItem("mbGitLastSavedHash:proj-a", "v2:old-hash");
            mockActivity.blocks.isLoading = jest.fn(() => true);
            mockActivity.blocks.runAfterLoad = jest.fn(cb => {
                onLoadComplete = cb;
            });
            mockActivity.prepareExport.mockReturnValue("partial-workspace");

            gitDropdown.onSaveLocally();

            expect(mockActivity.prepareExport).not.toHaveBeenCalled();
            expect(mockActivity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);
            expect(localStorage.getItem("mbGitLastSavedHash:proj-a")).toBe("v2:old-hash");
            expect(gitDropdown._hasUnsavedChanges()).toBe(false);

            mockActivity.blocks.isLoading = jest.fn(() => false);
            mockActivity.prepareExport.mockReturnValue("complete-workspace");
            onLoadComplete();

            expect(localStorage.getItem("mbGitLastSavedHash:proj-a")).toBe(
                "v2:" + gitDropdown._simpleHash("complete-workspace")
            );

            // A deferred save queued for another project must not overwrite the new project's hash.
            mockActivity.blocks.isLoading = jest.fn(() => true);
            gitDropdown.onSaveLocally();
            projectId = "proj-b";
            mockActivity.blocks.isLoading = jest.fn(() => false);
            onLoadComplete();
            expect(localStorage.getItem("mbGitLastSavedHash:proj-b")).toBeNull();
        });

        test("onSaveLocally safely returns when loading without runAfterLoad", () => {
            localStorage.setItem("mbGitLastSavedHash", "v2:old-hash");
            mockActivity.blocks.isLoading = jest.fn(() => true);
            delete mockActivity.blocks.runAfterLoad;

            gitDropdown.onSaveLocally();

            expect(mockActivity.prepareExport).not.toHaveBeenCalled();
            expect(localStorage.getItem("mbGitLastSavedHash")).toBe("v2:old-hash");
            expect(gitDropdown._hasUnsavedChanges()).toBe(false);
        });

        test("handles legacy unprefixed hashes alongside v2 turtle-state hashes", () => {
            const startBlock = JSON.stringify([
                [
                    0,
                    [
                        "start",
                        {
                            id: 1,
                            collapsed: false,
                            xcor: 0,
                            ycor: 0,
                            heading: 90,
                            color: 40,
                            shade: 60,
                            pensize: 8,
                            grey: 80
                        }
                    ],
                    358,
                    182,
                    [null, null, null]
                ]
            ]);
            const modifiedBlock = JSON.stringify([
                [
                    0,
                    [
                        "start",
                        {
                            id: 1,
                            collapsed: true,
                            xcor: 0,
                            ycor: 0,
                            heading: 90,
                            color: 40,
                            shade: 60,
                            pensize: 8,
                            grey: 80
                        }
                    ],
                    358,
                    182,
                    [null, null, null]
                ]
            ]);

            // Legacy unprefixed baseline compares raw hashes.
            localStorage.setItem("mbGitLastSavedHash", gitDropdown._simpleHash(startBlock));
            mockActivity.prepareExport.mockReturnValue(startBlock);
            expect(gitDropdown._hasUnsavedChanges()).toBe(false);

            mockActivity.prepareExport.mockReturnValue(modifiedBlock);
            expect(gitDropdown._hasUnsavedChanges()).toBe(true);
        });

        test("ignores deferred turtle state changes on start/drum blocks", () => {
            const before = JSON.stringify([
                [
                    0,
                    [
                        "start",
                        {
                            id: 1,
                            collapsed: false,
                            xcor: 0,
                            ycor: 0,
                            heading: 0,
                            color: 0,
                            shade: 50,
                            pensize: 5,
                            grey: 100
                        }
                    ],
                    358,
                    182,
                    [null, null, null]
                ]
            ]);
            const after = JSON.stringify([
                [
                    0,
                    [
                        "start",
                        {
                            id: 99,
                            collapsed: false,
                            xcor: 42,
                            ycor: -18,
                            heading: 90,
                            color: 40,
                            shade: 60,
                            pensize: 8,
                            grey: 80
                        }
                    ],
                    358,
                    182,
                    [null, null, null]
                ]
            ]);
            const collapsed = JSON.stringify([
                [
                    0,
                    [
                        "start",
                        {
                            id: 99,
                            collapsed: true,
                            xcor: 42,
                            ycor: -18,
                            heading: 90,
                            color: 40,
                            shade: 60,
                            pensize: 8,
                            grey: 80
                        }
                    ],
                    358,
                    182,
                    [null, null, null]
                ]
            ]);

            mockActivity.prepareExport.mockReturnValue(before);
            gitDropdown.onSaveLocally();

            mockActivity.prepareExport.mockReturnValue(after);
            expect(gitDropdown._hasUnsavedChanges()).toBe(false);

            mockActivity.prepareExport.mockReturnValue(collapsed);
            expect(gitDropdown._hasUnsavedChanges()).toBe(true);
        });

        test("_restoreCommit keeps current blocks when projectData is malformed JSON", async () => {
            await gitDropdown._restoreCommit({
                sha: "bad-sha-1",
                message: "Corrupt",
                projectData: "{bad json"
            });

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });

        test("_restoreCommit keeps current blocks when projectData is not an object", async () => {
            await gitDropdown._restoreCommit({
                sha: "bad-sha-2",
                message: "Invalid",
                projectData: "123"
            });

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });

        test("_restoreCommit keeps current blocks when projectData parses to null", async () => {
            await gitDropdown._restoreCommit({
                sha: "bad-sha-3",
                message: "Null",
                projectData: "null"
            });

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });

        test("_restoreCommit keeps current blocks when projectData is a plain object", async () => {
            await gitDropdown._restoreCommit({
                sha: "bad-sha-4",
                message: "Plain object",
                projectData: "{}"
            });

            expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });

        test.each([
            ["empty plain object", {}],
            ["plain object with blocks property", { blocks: [] }],
            ["serialized plain object", "{}"],
            ["array containing null", [null]],
            ["serialized array containing null", "[null]"],
            ["array containing primitive", [123]],
            ["array containing empty block tuple", [[]]],
            ["incomplete block record missing connections", [[0, "start"]]],
            ["serialized incomplete block record", '[[0, "start"]]'],
            [
                "incomplete block record before valid block",
                [
                    [0, "start"],
                    [1, "note", 0, 0, [null, null]]
                ]
            ],
            ["block entry with non-array connections field", [[0, "start", 0, 0, "bad"]]],
            ["metadata-only payload without loadable blocks", [[0, "_saved_font_scale", 0, 0, 1]]],
            [
                "valid block followed by malformed trailing block record",
                [
                    [0, "forward", 0, 0, [null, null]],
                    [1, "note", 0, 0, "bad"]
                ]
            ],
            [
                "valid block followed by array-like trailing connection object",
                [
                    [0, "forward", 0, 0, [null, null]],
                    [1, "forward", 0, 0, { 0: null, 1: 0, length: 2 }]
                ]
            ],
            [
                "valid block followed by malformed numeric record",
                [
                    [0, "forward", 0, 0, [null, null]],
                    [1, 99, "bad"]
                ]
            ],
            ["out-of-range positive dock target", [[0, "start", 0, 0, [null, 99]]]],
            ["out-of-range negative dock target", [[0, "start", 0, 0, [null, -1]]]],
            ["non-integer dock target", [[0, "start", 0, 0, [null, 1.5]]]],
            [
                "incomplete legacy note with fewer than 3 connections",
                [[0, "note", 0, 0, [null, null]]]
            ],
            [
                "incomplete legacy vibrato with fewer than 2 connections",
                [[0, "vibrato", 0, 0, [null]]]
            ],
            [
                "incomplete settimbre with fewer than 2 connections",
                [[0, "settimbre", 0, 0, [null]]]
            ],
            [
                "parent cycle that the clamp repair would close",
                [
                    [0, "vibrato", 0, 0, [1, null, null, null, 1]],
                    [1, "forward", 0, 0, [0, null]]
                ]
            ]
        ])(
            "_restoreCommit rejects structurally invalid %s without clearing workspace or saved state",
            async (_label, badPayload) => {
                const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
                const toastSpy = jest.spyOn(gitDropdown, "_showToast");
                const saveLocallySpy = jest.spyOn(gitDropdown, "onSaveLocally");

                localStorage.setItem(gitDropdown._projectKey("mbGitCurrentSha"), "existing-sha");
                localStorage.setItem(
                    gitDropdown._projectKey("mbGitCurrentDraftId"),
                    "existing-draft"
                );

                await gitDropdown._restoreCommit({
                    sha: "bad-struct-sha",
                    message: "Structurally Invalid Moment",
                    projectData: badPayload
                });

                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
                expect(saveLocallySpy).not.toHaveBeenCalled();
                expect(localStorage.getItem(gitDropdown._projectKey("mbGitCurrentSha"))).toBe(
                    "existing-sha"
                );
                expect(localStorage.getItem(gitDropdown._projectKey("mbGitCurrentDraftId"))).toBe(
                    "existing-draft"
                );
                expect(toastSpy).toHaveBeenCalledWith(
                    "Could not travel back to that version. Try again.",
                    "error"
                );
                toastSpy.mockRestore();
                saveLocallySpy.mockRestore();
                errorSpy.mockRestore();
            }
        );

        test("_restoreCommit preserves valid blocks followed by trailing legacy metadata", async () => {
            const legacyProjectData = [
                [0, "start", 0, 0, [null, null]],
                [1, "_saved_font_scale", 0, 0, 1]
            ];

            await gitDropdown._restoreCommit({
                sha: "legacy-meta-sha",
                message: "Legacy Moment",
                projectData: legacyProjectData
            });

            expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(legacyProjectData);
            expect(localStorage.getItem("mbGitCurrentSha")).toBe("legacy-meta-sha");
        });

        test("_restoreCommit preserves valid blocks followed by deprecated playbackQueue entries", async () => {
            const legacyProjectData = [
                [0, "start", 0, 0, [null, null]],
                [1, 2, [0, "penup"]]
            ];

            await gitDropdown._restoreCommit({
                sha: "legacy-pq-sha",
                message: "Legacy Playback Queue",
                projectData: legacyProjectData
            });

            expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(legacyProjectData);
            expect(localStorage.getItem("mbGitCurrentSha")).toBe("legacy-pq-sha");
        });

        test.each([
            ["self-referencing block on child dock", [[0, "start", 0, 0, [null, 0]]]],
            ["self-referencing block on parent dock", [[0, "start", 0, 0, [0, null]]]],
            ["serialized self-referencing block", JSON.stringify([[0, "start", 0, 0, [null, 0]]])],
            [
                "self-referencing block followed by trailing legacy metadata",
                [
                    [0, "start", 0, 0, [null, 0]],
                    [1, "_saved_font_scale", 0, 0, 1]
                ]
            ],
            [
                "two-block circular connection",
                [
                    [0, "start", 0, 0, [null, 1]],
                    [1, "note", 0, 0, [0, 0]]
                ]
            ],
            [
                "two-block parent-dock circular connection",
                [
                    [0, "start", 0, 0, [1, null]],
                    [1, "forward", 0, 0, [0, null]]
                ]
            ],
            [
                "three-block circular connection",
                [
                    [0, "start", 0, 0, [null, 1]],
                    [1, "repeat", 0, 0, [0, 2, null]],
                    [2, "note", 0, 0, [1, 1]]
                ]
            ]
        ])(
            "_restoreCommit rejects %s before clearing workspace, SHA, or draft",
            async (_label, cyclicPayload) => {
                const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
                const toastSpy = jest.spyOn(gitDropdown, "_showToast");
                const saveLocallySpy = jest.spyOn(gitDropdown, "onSaveLocally");

                localStorage.setItem(gitDropdown._projectKey("mbGitCurrentSha"), "existing-sha");
                localStorage.setItem(
                    gitDropdown._projectKey("mbGitCurrentDraftId"),
                    "existing-draft"
                );

                await gitDropdown._restoreCommit({
                    sha: "cyclic-sha",
                    message: "Cyclic Moment",
                    projectData: cyclicPayload
                });

                expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
                expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
                expect(saveLocallySpy).not.toHaveBeenCalled();
                expect(localStorage.getItem(gitDropdown._projectKey("mbGitCurrentSha"))).toBe(
                    "existing-sha"
                );
                expect(localStorage.getItem(gitDropdown._projectKey("mbGitCurrentDraftId"))).toBe(
                    "existing-draft"
                );
                expect(toastSpy).toHaveBeenCalledWith(
                    "Could not travel back to that version. Try again.",
                    "error"
                );
                toastSpy.mockRestore();
                saveLocallySpy.mockRestore();
                errorSpy.mockRestore();
            }
        );

        test("_restoreCommit still restores valid parent-child block trees", async () => {
            const treeProjectData = [
                [0, "start", 0, 0, [null, 1]],
                [1, "note", 0, 0, [0, 2, null]],
                [2, "number", 0, 0, [1, null]]
            ];

            await gitDropdown._restoreCommit({
                sha: "valid-tree-sha",
                message: "Valid Tree",
                projectData: treeProjectData
            });

            expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(treeProjectData);
            expect(localStorage.getItem("mbGitCurrentSha")).toBe("valid-tree-sha");
        });

        test("_restoreCommit preserves repairable clamp successor with stale out-of-range parent pointer", async () => {
            const repairableProjectData = [
                [0, "backward", 0, 0, [null, 1]],
                [1, "forward", 0, 0, [99, null]]
            ];

            await gitDropdown._restoreCommit({
                sha: "repairable-clamp-sha",
                message: "Repairable Clamp",
                projectData: repairableProjectData
            });

            expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(repairableProjectData);
            expect(localStorage.getItem("mbGitCurrentSha")).toBe("repairable-clamp-sha");
        });
    });

    test("does not restore a different draft with the same message", async () => {
        jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
        jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
            data: [
                {
                    draftId: "draft-1",
                    message: "Test",
                    projectData: [["wrong-block"]]
                }
            ]
        });

        await gitDropdown._restoreCommit({
            sha: "target-sha",
            message: "Test"
        });

        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
    });

    test("restores the exact SHA when commit messages are identical", async () => {
        const projectData = [[0, "start", 0, 0, [null, null]]];

        jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
        jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
            data: [
                {
                    sha: "wrong-sha",
                    message: "Test",
                    projectData: [[0, "note", 0, 0, [null, null]]]
                },
                {
                    sha: "target-sha",
                    message: "Test",
                    projectData
                }
            ]
        });

        await gitDropdown._restoreCommit({
            sha: "target-sha",
            message: "Test"
        });

        expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(projectData);
    });

    test("restores the matching offline draft when messages are identical", async () => {
        const projectData = [[0, "start", 0, 0, [null, null]]];
        jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
        jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
            data: [
                {
                    draftId: "other",
                    message: "Test",
                    projectData: [[0, "note", 0, 0, [null, null]]]
                },
                { draftId: "target", message: "Test", projectData }
            ]
        });

        await gitDropdown._restoreCommit({ draftId: "target", message: "Test" });

        expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith(projectData);
        const key = gitDropdown._projectKey("mbGitCurrentDraftId");
        expect(localStorage.getItem(key)).toBe("target");
    });

    test("keeps the project intact when the requested offline draft is missing", async () => {
        jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
        jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
            data: [
                {
                    draftId: "other",
                    message: "Test",
                    projectData: [[0, "note", 0, 0, [null, null]]]
                }
            ]
        });

        await gitDropdown._restoreCommit({ draftId: "target", message: "Test" });

        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
    });

    // ── 5. Open Project Binding ─────────────────────────────────────────────
    describe("Time Travel path", () => {
        // A fake panel: stops stacked 100px tall (or the given heights) with a
        // 72px gap, node on alternating sides. The panel can sit anywhere on screen.
        const panel = (count, { heights = [], left = 0, top: wrapTop = 0 } = {}) => {
            const wrap = document.createElement("div");
            const rect = (left, top, width, height) => () => ({
                left,
                top,
                width,
                height,
                right: left + width,
                bottom: top + height
            });
            let top = wrapTop + 36;
            for (let i = 0; i < count; i++) {
                const height = heights[i] ?? 100;
                const stop = document.createElement("div");
                stop.className = "git-tt-stop";
                stop.getBoundingClientRect = rect(left, top, 500, height);
                const node = document.createElement("div");
                node.className = "git-tt-node";
                node.getBoundingClientRect = rect(left + (i % 2 ? 10 : 426), top + 18, 64, 64);
                stop.appendChild(node);
                wrap.appendChild(stop);
                top += height + 72;
            }
            wrap.getBoundingClientRect = rect(left, wrapTop, 500, top - wrapTop);
            return wrap;
        };
        // every number in the path, as [x, y] pairs per curve
        const curves = wrap =>
            wrap
                .querySelector("path")
                .getAttribute("d")
                .split("M ")
                .filter(seg => seg.trim())
                .map(seg => {
                    const n = seg.replace("C", "").trim().split(/\s+/).map(Number);
                    return [0, 2, 4, 6].map(i => [n[i], n[i + 1]]);
                });
        const segments = wrap =>
            wrap
                .querySelector("path")
                .getAttribute("d")
                .trim()
                .split("M ")
                .filter(Boolean)
                .map(seg =>
                    seg
                        .replace("C", "")
                        .trim()
                        .split(/\s+/)
                        .map(Number)
                        .filter((_n, i) => i % 2 === 1)
                );

        test("draws each curve in the gap between stops, not over their text", () => {
            const wrap = panel(3);

            gitDropdown._drawTimeTravelPath(wrap);

            // the y of each point: a curve leaves the bottom of one stop (136, 308),
            // bends halfway through the gap, and lands on top of the next (208, 380)
            expect(segments(wrap)).toEqual([
                [136, 172, 172, 208],
                [308, 344, 344, 380]
            ]);
        });

        test("measures from the panel, wherever it is and however tall each stop is", () => {
            // stops of 100, 160 and 60px, in a panel 40px from the left and 200px down
            const wrap = panel(3, { heights: [100, 160, 60], left: 40, top: 200 });

            gitDropdown._drawTimeTravelPath(wrap);

            // bottom of stop 1 (136) to top of stop 2 (208), then bottom of the
            // tall stop 2 (368) to top of stop 3 (440), all inside the panel
            expect(curves(wrap)).toEqual([
                [
                    [360, 136],
                    [360, 172],
                    [140, 172],
                    [140, 208]
                ],
                [
                    [140, 368],
                    [140, 404],
                    [360, 404],
                    [360, 440]
                ]
            ]);
        });

        test("draws nothing for an empty panel", () => {
            const wrap = panel(0);

            gitDropdown._drawTimeTravelPath(wrap);

            expect(wrap.querySelector("svg")).toBeNull();
        });

        test("draws nothing for a single stop", () => {
            const wrap = panel(1);

            gitDropdown._drawTimeTravelPath(wrap);

            expect(wrap.querySelector("svg")).toBeNull();
        });
    });

    describe("Open Project Binding", () => {
        const useProject = gitData => {
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => gitData);
        };
        const guitar = {
            projectId: "guitar",
            repoName: "guitar-song",
            hashedKey: "guitar-key",
            displayName: "Guitar Song"
        };
        const copy = {
            projectId: "copy",
            repoName: "",
            hashedKey: "",
            displayName: "Guitar Song (Copy)"
        };

        test("commits to the repo of the open project, not one left in storage", async () => {
            localStorage.setItem("mbGitRepoName", "drum-beat");
            localStorage.setItem("mbGitHashedKey", "drum-key");
            useProject(guitar);
            useSaveQueue("guitar");
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);

            await gitDropdown._showCommitFlow();

            const edit = global.fetch.mock.calls.find(call => call[0].includes("/edit"));
            const body = JSON.parse(edit[1].body);
            expect(body.repoName).toBe("guitar-song");
            expect(body.key).toBe("guitar-key");
        });

        test("an untracked copy cannot commit to the repo it was copied from", async () => {
            localStorage.setItem("mbGitRepoName", "guitar-song");
            localStorage.setItem("mbGitHashedKey", "guitar-key");
            useProject(copy);

            gitDropdown._syncMenuState();
            await gitDropdown._showCommitFlow();

            expect(mockItemCreate.style.display).toBe("list-item");
            expect(mockItemCommit.style.display).toBe("none");
            expect(global.fetch).not.toHaveBeenCalled();
            expect(window.MBDialog.alert).toHaveBeenCalledWith(
                expect.any(String),
                "Not Tracking Yet"
            );
        });

        test("an untracked copy can start its own tracking", async () => {
            localStorage.setItem("mbGitRepoName", "guitar-song");
            useProject(copy);
            const doCreate = jest.spyOn(gitDropdown, "_doCreate").mockResolvedValue();

            await gitDropdown._showCreateFlow();

            expect(window.MBDialog.alert).not.toHaveBeenCalled();
            expect(doCreate).toHaveBeenCalled();
        });

        test("links the new repo to the project tracking started in", async () => {
            useProject({ ...copy, projectId: "guitar" });
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);

            await gitDropdown._doCreate("guitar-song", "Guitar Song", "");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_GIT_CREATED", projectId: "guitar" }),
                "*"
            );
        });

        test("queues offline tracking for the open project", async () => {
            useProject({ ...copy, projectId: "guitar" });
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);

            await gitDropdown._doCreate("guitar-song", "Guitar Song", "");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_OFFLINE_CREATE", projectId: "guitar" }),
                "*"
            );
        });

        test("saves an offline draft under the open project", async () => {
            localStorage.setItem("mbGitCurrentProjectId", "drums");
            useProject(guitar);
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);

            await gitDropdown._doCommit("guitar-song", "guitar-key", "Offline snapshot");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_OFFLINE_COMMIT", projectId: "guitar" }),
                window.location.origin
            );
        });

        test("keeps tracking on the project it started in when the project changes during the save", async () => {
            useProject({ ...copy, projectId: "guitar" });
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            mockActivity.saveLocally.mockImplementation(async () => useProject(copy));

            await gitDropdown._doCreate("guitar-song", "Guitar Song", "");

            expect(mockIframe.contentWindow.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_GIT_CREATED", projectId: "guitar" }),
                "*"
            );
        });

        test("keeps a draft on the project it started in when the project changes mid-commit", async () => {
            useProject(guitar);
            const manager = useSaveQueue("guitar");
            const dispatch = jest.spyOn(manager, "dispatchOnline");
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockImplementationOnce(async () => {
                useProject(copy);
                throw new TypeError("Failed to fetch");
            });

            await gitDropdown._doCommit("guitar-song", "guitar-key", "Lost connection");

            expect(dispatch).toHaveBeenCalledWith(
                "guitar",
                expect.anything(),
                "Lost connection",
                expect.any(Number),
                expect.any(Function),
                "guitar-song"
            );
            expect(localStorage.getItem("mbGitLastSavedHash:copy")).toBeNull();
        });

        test("keeps the Time Travel position of each project", async () => {
            const drums = { ...guitar, projectId: "drums", repoName: "drum-beat" };
            useProject(guitar);
            await gitDropdown._restoreCommit({ sha: "riff-sha", message: "Riff", projectData: [] });
            useProject(drums);
            await gitDropdown._restoreCommit({
                sha: "groove-sha",
                message: "Groove",
                projectData: []
            });
            useProject(guitar);

            gitDropdown._renderHistoryPanel([
                { sha: "chorus-sha", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "riff-sha", message: "Riff", date: "2026-10-23T10:00:00Z" }
            ]);

            const here = document.querySelector(".git-tt-stop.now-stop .git-tt-msg");
            expect(here.textContent).toBe("Riff");
            gitDropdown._closeHistoryPanel();
        });

        test("does not report unsaved changes saved by another project", () => {
            useProject(guitar);
            mockActivity.prepareExport.mockReturnValue("guitar blocks");
            gitDropdown.onSaveLocally();
            useProject({ ...guitar, projectId: "drums" });
            mockActivity.prepareExport.mockReturnValue("drum blocks");
            gitDropdown.onSaveLocally();
            useProject(guitar);
            mockActivity.prepareExport.mockReturnValue("guitar blocks");

            expect(gitDropdown._hasUnsavedChanges()).toBe(false);
        });

        test("shows the new repo before Planet links it to the project", async () => {
            useProject({ ...copy, projectId: "guitar" });
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockResolvedValueOnce({
                ok: true,
                status: 201,
                json: () => Promise.resolve({ repository: "guitar-song", key: "guitar-key" })
            });

            await gitDropdown._doCreate("guitar-song", "Guitar Song", "");

            expect(mockItemCommit.style.display).toBe("list-item");
            expect(global.fetch).toHaveBeenLastCalledWith(
                expect.stringContaining("commitHistory?repoName=guitar-song")
            );
        });

        test("finishes a commit on its own project after a switch", async () => {
            localStorage.setItem("mbGitCurrentSha:guitar", "riff-sha");
            localStorage.setItem("mbGitCurrentSha:drums", "groove-sha");
            useProject(guitar);
            useSaveQueue("guitar");
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockImplementationOnce(async () => {
                useProject({ ...guitar, projectId: "drums", repoName: "drum-beat" });
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({ message: "Project updated successfully" })
                };
            });

            await gitDropdown._doCommit("guitar-song", "guitar-key", "Chorus");

            expect(localStorage.getItem("mbGitCurrentSha:guitar")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentSha:drums")).toBe("groove-sha");
            expect(localStorage.getItem("mbGitLastSavedHash:drums")).toBeNull();
        });

        test("does not show a new repo on a project opened while tracking started", async () => {
            useProject({ ...copy, projectId: "guitar" });
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
            global.fetch.mockImplementationOnce(async () => {
                useProject(copy);
                return {
                    ok: true,
                    status: 201,
                    json: () => Promise.resolve({ repository: "guitar-song", key: "guitar-key" })
                };
            });

            await gitDropdown._doCreate("guitar-song", "Guitar Song", "");

            expect(mockItemCommit.style.display).toBe("none");
            expect(localStorage.getItem("mbGitLastSavedHash:copy")).toBeNull();
        });

        test("finishes an offline draft on its own project after a switch", async () => {
            useProject(guitar);
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true);
            jest.spyOn(gitDropdown, "_waitForMessage").mockImplementation(async () => {
                useProject(copy);
                return { success: true };
            });

            await gitDropdown._doCommit("guitar-song", "guitar-key", "Offline snapshot");

            expect(localStorage.getItem("mbGitLastSavedHash:copy")).toBeNull();
        });

        test("Time Travel loads the history of the open project's repo", async () => {
            useProject(guitar);
            gitDropdown._prefetchCommits();
            useProject({ ...guitar, projectId: "drums", repoName: "drum-beat" });
            jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({ data: [] });

            await gitDropdown._showHistoryPanel();

            expect(global.fetch).toHaveBeenLastCalledWith(
                expect.stringContaining("commitHistory?repoName=drum-beat")
            );
        });
    });

    // ── 6. Iframe Message Handlers ──────────────────────────────────────────
    describe("Iframe Message Listeners", () => {
        test("MB_GIT_STATE updates active repo credentials and syncs menu", () => {
            window.dispatchEvent(
                new MessageEvent("message", {
                    data: {
                        type: "MB_GIT_STATE",
                        repoName: "planet-project-xyz",
                        hashedKey: "planet-key-xyz",
                        projectName: "Planet Project",
                        projectId: "p99"
                    },
                    origin: window.location.origin,
                    source: mockIframe.contentWindow
                })
            );

            expect(localStorage.getItem("mbGitRepoName")).toBe("planet-project-xyz");
            expect(localStorage.getItem("mbGitHashedKey")).toBe("planet-key-xyz");
            expect(localStorage.getItem("mbGitDisplayName")).toBe("Planet Project");
            expect(localStorage.getItem("mbGitCurrentProjectId")).toBe("p99");

            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "My project: Planet Project"
            );
        });

        test("MB_GIT_STATE updates git state when active project is deleted and replaced by a tracked project", async () => {
            // Project A was active and had Git state
            localStorage.setItem("mbGitRepoName", "project-a-repo");
            localStorage.setItem("mbGitHashedKey", "project-a-key");
            localStorage.setItem("mbGitDisplayName", "Project A");
            localStorage.setItem("mbGitCurrentProjectId", "proj-a");

            // Project A is deleted and project B becomes active, sending MB_GIT_STATE
            window.dispatchEvent(
                new MessageEvent("message", {
                    data: {
                        type: "MB_GIT_STATE",
                        repoName: "project-b-repo",
                        hashedKey: "project-b-key",
                        projectName: "Project B",
                        projectId: "proj-b"
                    },
                    origin: window.location.origin,
                    source: mockIframe.contentWindow
                })
            );

            // Git menu receives project B's credentials rather than retaining project A's
            expect(localStorage.getItem("mbGitRepoName")).toBe("project-b-repo");
            expect(localStorage.getItem("mbGitHashedKey")).toBe("project-b-key");
            expect(localStorage.getItem("mbGitDisplayName")).toBe("Project B");
            expect(localStorage.getItem("mbGitCurrentProjectId")).toBe("proj-b");

            // Subsequent Git actions commit to project B's repository, NOT project A's
            const doCommitSpy = jest.spyOn(gitDropdown, "_doCommit").mockResolvedValue();
            await gitDropdown._showCommitFlow();
            expect(doCommitSpy).toHaveBeenCalledWith(
                "project-b-repo",
                "project-b-key",
                expect.any(String)
            );
            expect(doCommitSpy).not.toHaveBeenCalledWith(
                "project-a-repo",
                expect.anything(),
                expect.anything()
            );
        });

        test("MB_GIT_STATE clears git state when active project is deleted and replacement project is untracked", async () => {
            // Project A was active and had Git state
            localStorage.setItem("mbGitRepoName", "project-a-repo");
            localStorage.setItem("mbGitHashedKey", "project-a-key");
            localStorage.setItem("mbGitDisplayName", "Project A");
            localStorage.setItem("mbGitCurrentProjectId", "proj-a");

            // Project A is deleted and replacement Project B has no git state
            window.dispatchEvent(
                new MessageEvent("message", {
                    data: {
                        type: "MB_GIT_STATE",
                        repoName: "",
                        hashedKey: "",
                        projectName: "Project B",
                        projectId: "proj-b"
                    },
                    origin: window.location.origin,
                    source: mockIframe.contentWindow
                })
            );

            // Git menu clears project A's credentials rather than retaining them
            expect(localStorage.getItem("mbGitRepoName")).toBeNull();
            expect(localStorage.getItem("mbGitHashedKey")).toBeNull();
            expect(localStorage.getItem("mbGitDisplayName")).toBeNull();

            // Subsequent Git actions cannot accidentally associate project B's data with project A's repository
            const doCommitSpy = jest.spyOn(gitDropdown, "_doCommit");
            await gitDropdown._showCommitFlow();
            expect(window.MBDialog.alert).toHaveBeenCalledWith(
                'Start tracking your project first by clicking "Track my project".',
                "Not Tracking Yet"
            );
            expect(doCommitSpy).not.toHaveBeenCalled();
        });

        test("MB_NEW_PROJECT clears all tracking state immediately and prevents committing to old repo", async () => {
            localStorage.setItem("mbGitRepoName", "old-repo");
            localStorage.setItem("mbGitHashedKey", "old-key");
            localStorage.setItem("mbGitDisplayName", "Old Project");
            localStorage.setItem("mbGitLastSavedHash", "hash123");
            localStorage.setItem("mbGitCurrentSha", "sha123");
            localStorage.setItem("mbGitCurrentDraftId", "draft123");
            localStorage.setItem("mbGitCurrentProjectId", "proj123");

            const clearSpy = jest.spyOn(gitDropdown, "clearForNewProject");

            window.dispatchEvent(
                new MessageEvent("message", {
                    data: {
                        type: "MB_NEW_PROJECT"
                    },
                    origin: window.location.origin,
                    source: mockIframe.contentWindow
                })
            );

            expect(localStorage.getItem("mbGitRepoName")).toBeNull();
            expect(localStorage.getItem("mbGitHashedKey")).toBeNull();
            expect(localStorage.getItem("mbGitDisplayName")).toBeNull();
            expect(localStorage.getItem("mbGitLastSavedHash")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentSha")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentDraftId")).toBeNull();
            expect(localStorage.getItem("mbGitCurrentProjectId")).toBeNull();
            expect(clearSpy).toHaveBeenCalled();
            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "Start tracking my project"
            );

            // Subsequent commit flow cannot commit to deleted project
            const doCommitSpy = jest.spyOn(gitDropdown, "_doCommit");
            await gitDropdown._showCommitFlow();
            expect(window.MBDialog.alert).toHaveBeenCalledWith(
                'Start tracking your project first by clicking "Track my project".',
                "Not Tracking Yet"
            );
            expect(doCommitSpy).not.toHaveBeenCalled();
        });

        test("a recovered status refreshes history without announcing a new upload", () => {
            const prefetch = jest
                .spyOn(gitDropdown, "_prefetchCommits")
                .mockImplementation(() => {});
            const toast = jest.spyOn(gitDropdown, "_showToast");
            window.dispatchEvent(
                new MessageEvent("message", {
                    data: { type: "MB_HISTORY_CHANGED", projectId: "p1" },
                    origin: window.location.origin,
                    source: mockIframe.contentWindow
                })
            );
            expect(prefetch).toHaveBeenCalled();
            expect(toast).not.toHaveBeenCalled();
        });

        test("MB_SYNC_COMPLETE invalidates prefetch cache and triggers commits refresh", () => {
            const prefetchSpy = jest.spyOn(gitDropdown, "_prefetchCommits");

            localStorage.setItem("mbGitRepoName", "synced-repo");

            window.dispatchEvent(
                new MessageEvent("message", {
                    data: {
                        type: "MB_SYNC_COMPLETE",
                        synced: 2
                    },
                    origin: window.location.origin,
                    source: mockIframe.contentWindow
                })
            );

            expect(prefetchSpy).toHaveBeenCalled();
        });
    });

    describe("What changed between saved moments", () => {
        // Tiny saved projects: a start block, notes, and named actions.
        const project = ({ notes = 0, actions = [] } = {}) => {
            const blocks = [[0, ["start", { collapsed: false }], 100, 100, [null, null, null]]];
            let id = 1;
            for (let i = 0; i < notes; i++) blocks.push([id++, "newnote", 0, 0, [null]]);
            for (const name of actions) {
                const actionId = id++;
                const labelId = id++;
                blocks.push([actionId, ["action", { collapsed: false }], 0, 0, [null, labelId]]);
                blocks.push([labelId, ["text", { value: name }], 0, 0, [actionId]]);
                blocks.push([id++, "hidden", 0, 0, [actionId, null]]);
            }
            return blocks;
        };
        const respond = bySha => {
            global.fetch = jest.fn(async url => {
                const sha = new URL(url, "http://x").searchParams.get("sha");
                if (!(sha in bySha)) return { ok: false, status: 404, json: async () => null };
                return { ok: true, status: 200, json: async () => bySha[sha] };
            });
        };
        const lines = () =>
            [...document.querySelectorAll(".git-tt-changes")].map(el =>
                el.hidden ? null : el.textContent
            );

        beforeEach(() => {
            localStorage.setItem("mbGitRepoName", "my-song");
            jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(false);
        });

        afterEach(() => {
            gitDropdown._closeHistoryPanel();
            localStorage.clear();
        });

        test("counts added and removed blocks and new or removed actions", () => {
            const diff = gitDropdown._diffProjects(
                project({ notes: 3, actions: ["verse"] }),
                project({ notes: 5, actions: ["chorus"] })
            );

            expect(diff).toEqual({
                added: 2,
                removed: 0,
                newActions: ["chorus"],
                removedActions: ["verse"],
                edited: true
            });

            expect(gitDropdown._diffProjects(project({ notes: 5 }), project({ notes: 2 }))).toEqual(
                { added: 0, removed: 3, newActions: [], removedActions: [], edited: true }
            );
        });

        test("doesn't count hidden helper blocks", () => {
            const before = project();
            const after = [...project(), [9, "hidden", 0, 0, []], [10, "vspace", 0, 0, []]];

            expect(gitDropdown._diffProjects(before, after)).toEqual({
                added: 0,
                removed: 0,
                newActions: [],
                removedActions: [],
                edited: false
            });
        });

        test("counts every block, including the ones plugged into a slot", () => {
            const start = [0, ["start", { collapsed: false }], 100, 100, [null, null, null]];
            const note = [
                [1, ["newnote", { collapsed: false }], 0, 0, [0, 2, 5, null]],
                [2, "divide", 0, 0, [1, 3, 4]],
                [3, ["number", { value: 1 }], 0, 0, [2]],
                [4, ["number", { value: 4 }], 0, 0, [2]],
                [5, "vspace", 0, 0, [1, 6]],
                [6, "pitch", 0, 0, [5, 7, 8, null]],
                [7, ["solfege", { value: "sol" }], 0, 0, [6]],
                [8, ["number", { value: 4 }], 0, 0, [6]]
            ];

            const diff = gitDropdown._diffProjects([start], [start, ...note]);

            // everything but the hidden vspace
            expect(diff.added).toBe(7);
            expect(diff.removed).toBe(0);
        });

        test("sees a note length flipped from 1/4 to 4/1", () => {
            const note = (top, bottom) => [
                [0, ["start", { collapsed: false }], 100, 100, [null, 1, null]],
                [1, ["newnote", { collapsed: false }], 0, 0, [0, 2, null, null]],
                [2, "divide", 0, 0, [1, 3, 4]],
                [3, ["number", { value: top }], 0, 0, [2]],
                [4, ["number", { value: bottom }], 0, 0, [2]]
            ];

            expect(gitDropdown._diffProjects(note(1, 4), note(4, 1)).edited).toBe(true);
            expect(gitDropdown._diffProjects(note(1, 4), note(1, 4)).edited).toBe(false);
        });

        test("ignores the hidden blocks the loader adds to the end of a stack", () => {
            const start = [0, ["start", { collapsed: false }], 100, 100, [null, 1, null]];
            // newnote is one of the blocks the loader gives a hidden next block
            const plain = [
                start,
                [1, ["newnote", { collapsed: false }], 0, 0, [0, 2, null, null]],
                [2, ["number", { value: 4 }], 0, 0, [1]]
            ];
            const loaded = [
                start,
                [1, ["newnote", { collapsed: false }], 0, 0, [0, 2, null, 3]],
                [2, ["number", { value: 4 }], 0, 0, [1]],
                [3, "hidden", 0, 0, [1, null]]
            ];

            expect(gitDropdown._diffProjects(plain, loaded).edited).toBe(false);
        });

        test("ignores a vspace between two flow blocks", () => {
            const plain = [
                [0, ["start", { collapsed: false }], 100, 100, [null, 1, null]],
                [1, "forward", 0, 0, [0, 2, null]],
                [2, ["number", { value: 9 }], 0, 0, [1]]
            ];
            const spaced = [
                [0, ["start", { collapsed: false }], 100, 100, [null, 4, null]],
                [4, "vspace", 0, 0, [0, 1]],
                [1, "forward", 0, 0, [4, 2, null]],
                [2, ["number", { value: 9 }], 0, 0, [1]]
            ];

            expect(gitDropdown._diffProjects(plain, spaced).edited).toBe(false);
        });

        test("sees saved widget data like Phrase Maker cells, but not collapsing", () => {
            const matrix = args => [[0, ["matrix", { collapsed: false, ...args }], 0, 0, [null]]];

            expect(
                gitDropdown._diffProjects(
                    matrix({ matrixCells: [[1, [2, 1], 0]] }),
                    matrix({ matrixCells: [[1, [2, 1], 3]] })
                ).edited
            ).toBe(true);
            expect(gitDropdown._diffProjects(matrix({}), matrix({ collapsed: true })).edited).toBe(
                false
            );
        });

        test("doesn't call it an edit when only the mouse moved by running the project", () => {
            const start = mouse => [
                [0, ["start", { id: 0, collapsed: false, heading: 0, ...mouse }], 0, 0, [null]]
            ];

            const ran = gitDropdown._diffProjects(
                start({ xcor: 0, ycor: 0 }),
                start({ xcor: 120, ycor: -40, heading: 90 })
            );
            expect(ran.edited).toBe(false);
            expect(gitDropdown._diffProjects(start({}), start({ muted: true })).edited).toBe(true);
        });

        test("keeps versions it already loaded when the connection drops", async () => {
            respond({ "new-sha": project({ notes: 3 }), "old-sha": project({ notes: 1 }) });
            const history = [
                { sha: "new-sha", message: "New", date: "2026-10-24T10:00:00Z" },
                { sha: "old-sha", message: "Old", date: "2026-10-23T10:00:00Z" }
            ];
            gitDropdown._renderHistoryPanel(history);
            await gitDropdown._changeSummaryPromise;
            const calls = global.fetch.mock.calls.length;

            gitDropdown._isOffline = jest.fn(() => true);
            gitDropdown._renderHistoryPanel(history);
            await gitDropdown._changeSummaryPromise;

            expect(lines()[0]).toBe("+2 blocks");
            expect(global.fetch.mock.calls.length).toBe(calls);
        });

        test("redraws the path once the summary lines are in", async () => {
            const data = { "new-sha": project({ notes: 3 }), "old-sha": project({ notes: 1 }) };
            // The versions arrive only after the panel is first drawn
            let release;
            const arrived = new Promise(resolve => (release = resolve));
            global.fetch = jest.fn(async url => {
                await arrived;
                const sha = new URL(url, "http://x").searchParams.get("sha");
                return { ok: true, status: 200, json: async () => data[sha] };
            });
            const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
            const spy = jest.spyOn(gitDropdown, "_drawTimeTravelPath");

            gitDropdown._renderHistoryPanel([
                { sha: "new-sha", message: "New", date: "2026-10-24T10:00:00Z" },
                { sha: "old-sha", message: "Old", date: "2026-10-23T10:00:00Z" }
            ]);
            await nextFrame();
            const firstDraws = spy.mock.calls.length;

            release();
            await gitDropdown._changeSummaryPromise;
            await nextFrame();

            expect(lines()[0]).toBe("+2 blocks");
            expect(spy.mock.calls.length).toBe(firstDraws + 1);
            spy.mockRestore();
        });

        test("says when blocks changed but nothing was added or removed", () => {
            const melody = (pitch, x = 0) => [
                [0, ["start", { collapsed: false }], x, 100, [null, 1, null]],
                [1, "pitch", x, 0, [0, 2, 3, null]],
                [2, ["solfege", { value: pitch }], 0, 0, [1]],
                [3, ["number", { value: 4 }], 0, 0, [1]]
            ];

            const newPitch = gitDropdown._diffProjects(melody("sol"), melody("do"));
            expect(newPitch).toEqual({
                added: 0,
                removed: 0,
                newActions: [],
                removedActions: [],
                edited: true
            });
            expect(gitDropdown._changeSummaryText(newPitch)).toBe("changed some blocks");

            // moving blocks around isn't a change
            expect(gitDropdown._diffProjects(melody("sol"), melody("sol", 400)).edited).toBe(false);
            // the line only says it when there's nothing else to say
            expect(gitDropdown._changeSummaryText({ ...newPitch, added: 1 })).toBe("+1 block");
        });

        test("treats data with no blocks in it as broken instead of an empty project", async () => {
            expect(gitDropdown._parseProjectData("[null]")).toBeNull();
            expect(gitDropdown._parseProjectData([])).toBeNull();
            expect(gitDropdown._parseProjectData({ blocks: [] })).toBeNull();
            expect(gitDropdown._parseProjectData("[[0, null], [1, [null, {}]]]")).toBeNull();
            expect(
                gitDropdown._parseProjectData([[0, ["start", {}], 0, 0, [null]]])
            ).not.toBeNull();

            respond({ "new-sha": project({ notes: 2 }), "old-sha": "[null]" });
            gitDropdown._renderHistoryPanel([
                { sha: "new-sha", message: "New", date: "2026-10-24T10:00:00Z" },
                { sha: "old-sha", message: "Old", date: "2026-10-23T10:00:00Z" }
            ]);
            await gitDropdown._changeSummaryPromise;

            expect(lines()).toEqual([null, null]);
        });

        test("writes a short line, using singular and plural strings", () => {
            const line = diff =>
                gitDropdown._changeSummaryText({
                    added: 0,
                    removed: 0,
                    newActions: [],
                    removedActions: [],
                    ...diff
                });

            expect(line({ added: 1 })).toBe("+1 block");
            expect(line({ added: 4, removed: 1, newActions: ["chorus"] })).toBe(
                "+4 blocks, -1 block, new action: chorus"
            );
            expect(line({ removed: 3, removedActions: ["intro"] })).toBe(
                "-3 blocks, removed action: intro"
            );
            expect(line({})).toBe("");
        });

        test("translates the line and keeps action names as typed", () => {
            const identity = global._;
            global._ = text => `[${text}]`;
            try {
                expect(
                    gitDropdown._changeSummaryText({
                        added: 2,
                        removed: 0,
                        newActions: ["Rock $& Roll"],
                        removedActions: []
                    })
                ).toBe("[+2 blocks], [new action: Rock $& Roll]");
            } finally {
                global._ = identity;
            }
        });

        test("shows what changed in each moment, comparing the oldest one with the start", async () => {
            respond({
                "chorus-sha": JSON.stringify(project({ notes: 4, actions: ["chorus"] })),
                "riff-sha": project({ notes: 2 }),
                "data-sha": project()
            });

            gitDropdown._renderHistoryPanel([
                { sha: "chorus-sha", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "riff-sha", message: "Riff", date: "2026-10-23T10:00:00Z" },
                { sha: "data-sha", message: "Add projectData.json", date: "2026-10-22T10:00:00Z" },
                { sha: "meta-sha", message: "Add metaData.json", date: "2026-10-22T09:00:00Z" }
            ]);
            await gitDropdown._changeSummaryPromise;

            expect(lines()).toEqual(["+4 blocks, new action: chorus", "+2 blocks"]);
        });

        test("shows no line when nothing changed or a version can't be loaded", async () => {
            respond({ "same-sha": project({ notes: 1 }), "older-sha": project({ notes: 1 }) });

            gitDropdown._renderHistoryPanel([
                { sha: "same-sha", message: "Renamed", date: "2026-10-24T10:00:00Z" },
                { sha: "older-sha", message: "Notes", date: "2026-10-23T10:00:00Z" },
                { sha: "lost-sha", message: "Lost", date: "2026-10-22T10:00:00Z" }
            ]);
            await gitDropdown._changeSummaryPromise;

            expect(lines()).toEqual([null, null, null]);
        });

        test("uses the saved data of offline moments without fetching", async () => {
            gitDropdown._isOffline.mockReturnValue(true);
            global.fetch = jest.fn();

            gitDropdown._renderHistoryPanel(
                [
                    {
                        sha: null,
                        draftId: "draft-1",
                        message: "Drums",
                        date: "2026-10-25T10:00:00Z",
                        projectData: JSON.stringify(project({ notes: 3 })),
                        _pending: true
                    },
                    {
                        sha: "cached-sha",
                        message: "Melody",
                        date: "2026-10-24T10:00:00Z",
                        projectData: project({ notes: 2 })
                    },
                    { sha: "remote-sha", message: "Intro", date: "2026-10-23T10:00:00Z" }
                ],
                true
            );
            await gitDropdown._changeSummaryPromise;

            expect(lines()).toEqual(["+1 block", null, null]);
            expect(global.fetch).not.toHaveBeenCalled();
        });

        test("fetches each saved moment once and tries a failed one again later", async () => {
            respond({ "b-sha": project({ notes: 1 }) });
            const commits = [
                { sha: "b-sha", message: "B", date: "2026-10-24T10:00:00Z" },
                { sha: "a-sha", message: "A", date: "2026-10-23T10:00:00Z" }
            ];

            gitDropdown._renderHistoryPanel(commits);
            await gitDropdown._changeSummaryPromise;
            expect(lines()).toEqual([null, null]);

            respond({ "a-sha": project() });
            gitDropdown._renderHistoryPanel(commits);
            await gitDropdown._changeSummaryPromise;

            expect(lines()[0]).toBe("+1 block");
            const urls = global.fetch.mock.calls.map(call => call[0]);
            expect(urls).toHaveLength(1);
            expect(urls[0]).toContain("repoName=my-song&sha=a-sha");
        });

        test("gives up quietly on a missing moment, a network error or broken data", async () => {
            global.fetch = jest.fn(() => Promise.reject(new TypeError("Failed to fetch")));

            expect(await gitDropdown._loadCommitData(null)).toBeNull();
            expect(await gitDropdown._loadCommitData({ sha: "net-sha" })).toBeNull();
            expect(await gitDropdown._loadCommitData({ projectData: "not json" })).toBeNull();
            expect(gitDropdown._commitDataCache.has("net-sha")).toBe(false);
        });

        test("only looks up the newest 10 moments", async () => {
            respond({});
            const commits = Array.from({ length: 14 }, (_x, i) => ({
                sha: `sha-${i}`,
                message: `Moment ${i}`,
                date: "2026-10-24T10:00:00Z"
            }));

            gitDropdown._renderHistoryPanel(commits);
            await gitDropdown._changeSummaryPromise;

            const shas = new Set(
                global.fetch.mock.calls.map(call =>
                    new URL(call[0], "http://x").searchParams.get("sha")
                )
            );
            expect(shas.size).toBe(11);
            expect(shas.has("sha-11")).toBe(false);
        });

        test("doesn't touch a panel that was closed before the data arrived", async () => {
            let release;
            const gate = new Promise(resolve => (release = resolve));
            global.fetch = jest.fn(async () => {
                await gate;
                return { ok: true, status: 200, json: async () => project({ notes: 1 }) };
            });

            gitDropdown._renderHistoryPanel([
                { sha: "b-sha", message: "B", date: "2026-10-24T10:00:00Z" },
                { sha: "a-sha", message: "A", date: "2026-10-23T10:00:00Z" }
            ]);
            const el = document.querySelector(".git-tt-changes");
            gitDropdown._closeHistoryPanel();
            release();
            await gitDropdown._changeSummaryPromise;

            expect(el.hidden).toBe(true);
            expect(el.textContent).toBe("");
        });
    });

    describe("_makeDraggable", () => {
        test("handles drag and drop correctly with requestAnimationFrame", () => {
            const previousRaf = window.requestAnimationFrame;
            const previousCancelRaf = window.cancelAnimationFrame;

            let rafCallback = null;
            window.requestAnimationFrame = jest.fn(cb => {
                rafCallback = cb;
                return 456;
            });
            window.cancelAnimationFrame = jest.fn();

            try {
                const frame = document.createElement("div");
                frame.getBoundingClientRect = () => ({ left: 10, top: 20 });
                Object.defineProperty(frame, "offsetWidth", { value: 100 });
                Object.defineProperty(frame, "offsetHeight", { value: 100 });
                frame.style.left = "0px";
                frame.style.top = "0px";
                const handle = document.createElement("div");

                gitDropdown._makeDraggable(frame, handle);

                const mousedown = new MouseEvent("mousedown", { clientX: 50, clientY: 60 });
                handle.dispatchEvent(mousedown);

                const mousemove = new MouseEvent("mousemove", { clientX: 100, clientY: 120 });
                document.dispatchEvent(mousemove);

                expect(window.requestAnimationFrame).toHaveBeenCalled();
                expect(rafCallback).not.toBeNull();

                const mouseup = new MouseEvent("mouseup");
                document.dispatchEvent(mouseup);

                expect(window.cancelAnimationFrame).toHaveBeenCalledWith(456);

                expect(frame.style.left).toBe("60px");
                expect(frame.style.top).toBe("80px");
            } finally {
                window.requestAnimationFrame = previousRaf;
                window.cancelAnimationFrame = previousCancelRaf;
            }
        });
    });

    describe("Remix credit in Time Travel", () => {
        const identity = global._;
        const commits = [{ sha: "riff-sha", message: "Riff", date: "2026-10-23T10:00:00Z" }];
        const useProject = remixedFrom => {
            mockActivity.planet.getCurrentGitRepoData = jest.fn(() => ({
                projectId: "remix",
                repoName: "remix-of-guitar-song",
                hashedKey: "remix-key",
                displayName: "Remix of Guitar Song",
                remixedFrom
            }));
        };
        const creditLine = () => document.querySelector(".git-tt-remix");

        afterEach(() => {
            global._ = identity;
            gitDropdown._closeHistoryPanel();
        });

        test("shows the project a remix came from", () => {
            useProject({ repoName: "guitar-song", projectName: "Guitar Song" });
            gitDropdown._renderHistoryPanel(commits);

            expect(creditLine().textContent).toBe("Remixed from Guitar Song");
        });

        test("uses the repo name when the original name is unknown", () => {
            useProject({ repoName: "rock-and-roll", projectName: "" });
            gitDropdown._renderHistoryPanel(commits);

            expect(creditLine().textContent).toBe("Remixed from Rock And Roll");
        });

        test("shows no credit for a project that isn't a remix", () => {
            useProject(null);
            gitDropdown._renderHistoryPanel(commits);

            expect(creditLine()).toBeNull();
        });

        test("translates the credit and keeps the name as typed", () => {
            global._ = text => `[${text}]`;
            useProject({ repoName: "rock-song", projectName: "Rock $& <b>Roll</b>" });
            gitDropdown._renderHistoryPanel(commits);

            expect(creditLine().textContent).toBe("[Remixed from Rock $& <b>Roll</b>]");
            expect(creditLine().querySelector("b")).toBeNull();
        });
    });

    describe("Time Travel translations", () => {
        const identity = global._;

        beforeEach(() => {
            global._ = text => `[${text}]`;
        });

        afterEach(() => {
            global._ = identity;
            gitDropdown._closeHistoryPanel();
        });

        test("relative times go through _()", () => {
            const ago = ms => new Date(Date.now() - ms).toISOString();
            const day = 24 * 60 * 60 * 1000;

            expect(gitDropdown._relativeTime(ago(0))).toBe("[Just now]");
            expect(gitDropdown._relativeTime(ago(60 * 1000))).toBe("[1 minute ago]");
            expect(gitDropdown._relativeTime(ago(5 * 60 * 1000))).toBe("[5 minutes ago]");
            expect(gitDropdown._relativeTime(ago(2 * 60 * 60 * 1000))).toBe("[2 hours ago]");
            expect(gitDropdown._relativeTime(ago(3 * day))).toBe("[3 days ago]");
            expect(gitDropdown._relativeTime(ago(65 * day))).toBe("[2 months ago]");
        });

        test("cleans up the previous history panel's listeners when it refreshes", () => {
            const cleanup = jest.fn();
            jest.spyOn(gitDropdown, "_makeDraggable").mockReturnValue(cleanup);
            gitDropdown._renderHistoryPanel([], true);
            gitDropdown._renderHistoryPanel([], true);
            expect(cleanup).toHaveBeenCalledTimes(1);
            gitDropdown._closeHistoryPanel();
            expect(cleanup).toHaveBeenCalledTimes(2);
        });

        test("the history panel text goes through _()", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "chorus-sha", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "riff-sha", message: "Riff", date: "2026-10-23T10:00:00Z" }
            ]);

            const text = selector => document.querySelector(selector).textContent;
            expect(text(".git-tt-title")).toBe("[Time Travel]");
            expect(text(".git-tt-subtitle")).toBe("[Every save, forever yours] ✦");
            expect(text(".git-tt-latest-badge")).toBe("[Latest]");
            expect(text(".git-tt-go-btn").trim()).toBe("[Go back to this version]");
            expect(document.body.textContent).toContain("[The very beginning]");
            expect(document.body.textContent).toContain("[Where your project started] ✦");
        });

        test("translated labels next to icons are shown as text, not parsed as HTML", () => {
            global._ = text => `<b>${text}</b>`;

            gitDropdown._renderHistoryPanel(
                [
                    {
                        sha: "draft-sha",
                        message: "Draft",
                        date: "2026-10-25T10:00:00Z",
                        _pending: true
                    },
                    { sha: "chorus-sha", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                    { sha: "riff-sha", message: "Riff", date: "2026-10-23T10:00:00Z" }
                ],
                true
            );

            const panel = document.querySelector(".git-tt-frame");
            expect(panel.querySelector("b")).toBeNull();
            expect(document.querySelector(".git-tt-go-btn").textContent).toContain(
                "<b>Go back to this version</b>"
            );
            expect(document.querySelector(".git-tt-sync-pending-badge").textContent).toContain(
                "<b>Sync Pending</b>"
            );
            expect(panel.textContent).toContain("<b>Showing locally saved drafts</b>");
            expect(panel.textContent).toContain("<b>4 more commits can be made</b>");
        });

        test("the start flag text goes through _() when you're at the start", () => {
            const clear = jest.spyOn(gitDropdown, "_clearChanges").mockImplementation(() => {});

            gitDropdown._renderHistoryPanel([], true);

            const text = selector => document.querySelector(selector).textContent;
            expect(text(".git-tt-you-here")).toBe("[YOU ARE HERE]");
            expect(text(".git-tt-sync-pending-badge")).toBe("[Setting Up Tracking]");
            expect(text(".git-tt-clear-btn").trim()).toBe("[Undo my changes]");

            document.querySelector(".git-tt-clear-btn").click();
            expect(clear).toHaveBeenCalledWith("origin", "[Start point]");
        });

        test("going back to the start uses a translated name", () => {
            const travel = jest
                .spyOn(gitDropdown, "_confirmTimeTravel")
                .mockImplementation(() => {});
            const riff = { sha: "riff-sha", message: "Riff", date: "2026-10-23T10:00:00Z" };

            gitDropdown._renderHistoryPanel([
                { sha: "chorus-sha", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                riff
            ]);

            const buttons = document.querySelectorAll(".git-tt-go-btn");
            buttons[buttons.length - 1].click();
            expect(travel).toHaveBeenCalledWith(riff, "[Start point]");
        });

        test("a cached commit with no message gets a translated name", async () => {
            jest.spyOn(console, "error").mockImplementation(() => {});
            jest.spyOn(gitDropdown, "_getRepoName").mockReturnValue("drum-beat");
            gitDropdown._prefetchRepo = "drum-beat";
            gitDropdown._prefetchPromise = Promise.resolve(null);
            jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
                data: [{ status: "synced", sha: "beat-sha", date: "2026-10-24T10:00:00Z" }]
            });

            await gitDropdown._showHistoryPanel();

            expect(document.querySelector(".git-tt-frame").textContent).toContain("[Saved moment]");
        });
    });

    // ── 7. SVG Icon Rendering ────────────────────────────────────────────────
    describe("SVG icon rendering (_parseSVG)", () => {
        afterEach(() => {
            const closeBtn = document.querySelector(".git-tt-frame .wftButton.close");
            if (closeBtn) closeBtn.click();
        });

        test("returns an SVG element, not a string or plain HTML element", () => {
            const svgStr =
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">' +
                '<path d="M210.3,56.34l-80-24"/></svg>';
            const el = gitDropdown._parseSVG(svgStr);

            expect(el).toBeInstanceOf(Element);
            expect(el.tagName.toLowerCase()).toBe("svg");
            expect(el.namespaceURI).toBe("http://www.w3.org/2000/svg");
        });

        test("preserves SVG child elements as real DOM nodes", () => {
            const svgStr =
                '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/>' +
                '<path d="M12 9v4l3 2"/></svg>';
            const el = gitDropdown._parseSVG(svgStr);

            expect(el.children.length).toBe(2);
            expect(el.children[0].tagName.toLowerCase()).toBe("circle");
            expect(el.children[1].tagName.toLowerCase()).toBe("path");
        });

        test("preserves SVG attributes on the returned element", () => {
            const svgStr =
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white">' +
                "<path/></svg>";
            const el = gitDropdown._parseSVG(svgStr);

            expect(el.getAttribute("viewBox")).toBe("0 0 256 256");
            expect(el.getAttribute("fill")).toBe("white");
        });

        test("each node icon in the rendered history panel is an SVG DOM element", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Verse", date: "2026-10-23T10:00:00Z" }
            ]);

            const nodes = document.querySelectorAll(".git-tt-node");
            expect(nodes.length).toBe(3);
            nodes.forEach(node => {
                const svg = node.querySelector("svg");
                expect(svg).not.toBeNull();
                expect(svg.tagName.toLowerCase()).toBe("svg");
                expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
            });
        });

        test("Undo and Go back button icons are each SVG DOM elements", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Verse", date: "2026-10-23T10:00:00Z" }
            ]);

            const clearBtn = document.querySelector(".git-tt-clear-btn");
            expect(clearBtn).not.toBeNull();
            const clearSvg = clearBtn.querySelector("svg");
            expect(clearSvg).not.toBeNull();
            expect(clearSvg.namespaceURI).toBe("http://www.w3.org/2000/svg");

            const goBtns = document.querySelectorAll(".git-tt-go-btn");
            expect(goBtns.length).toBeGreaterThanOrEqual(1);
            goBtns.forEach(btn => {
                const svg = btn.querySelector("svg");
                expect(svg).not.toBeNull();
                expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
            });
        });

        test("exercises all seven rotating icon variants", () => {
            const commits = Array.from({ length: 8 }, (_, i) => ({
                sha: `sha-${i}`,
                message: `Commit ${i}`,
                date: new Date(2026, 9, 24 - i).toISOString()
            }));
            gitDropdown._renderHistoryPanel(commits);

            const nodes = document.querySelectorAll(".git-tt-node");
            expect(nodes.length).toBe(9);
            nodes.forEach(node => {
                const svg = node.querySelector("svg");
                expect(svg).not.toBeNull();
                expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
            });
        });
    });

    // ── 8. Dropdown Items Rendering ───────────────────────────────────────────
    describe("History panel dropdown items", () => {
        afterEach(() => {
            const closeBtn = document.querySelector(".git-tt-frame .wftButton.close");
            if (closeBtn) closeBtn.click();
        });

        test("renders the correct number of stops (commits + origin flag)", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Verse", date: "2026-10-23T10:00:00Z" }
            ]);

            const stops = document.querySelectorAll(".git-tt-stop");
            expect(stops.length).toBe(3);
        });

        test("displays all commit messages in order", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Verse", date: "2026-10-23T10:00:00Z" },
                { sha: "sha-3", message: "Intro", date: "2026-10-22T10:00:00Z" }
            ]);

            const msgs = [...document.querySelectorAll(".git-tt-msg")];
            expect(msgs[0].textContent).toContain("Chorus");
            expect(msgs[1].textContent).toContain("Verse");
            expect(msgs[2].textContent).toContain("Intro");
        });

        test("marks the first (newest) commit as 'now' with YOU ARE HERE badge", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Verse", date: "2026-10-23T10:00:00Z" }
            ]);

            const nowStops = document.querySelectorAll(".now-stop");
            expect(nowStops.length).toBe(1);
            expect(nowStops[0].querySelector(".git-tt-you-here").textContent).toBe("YOU ARE HERE");
        });

        test("shows 'Undo my changes' on the current commit and 'Go back' on others", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Verse", date: "2026-10-23T10:00:00Z" }
            ]);

            expect(document.querySelectorAll(".git-tt-clear-btn").length).toBe(1);
            expect(document.querySelectorAll(".git-tt-go-btn").length).toBeGreaterThanOrEqual(1);
        });

        test("renders the origin flag with 'Where your project started'", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" }
            ]);

            const flags = document.querySelectorAll(".git-tt-flag-note");
            expect(flags.length).toBe(1);
            expect(flags[0].textContent).toBe("The very beginning");
        });

        test("filters out infrastructure commits (metaData/projectData)", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Add metaData.json", date: "2026-10-23T10:00:00Z" },
                { sha: "sha-3", message: "Add projectData.json", date: "2026-10-22T10:00:00Z" }
            ]);

            const msgs = [...document.querySelectorAll(".git-tt-msg")].map(el => el.textContent);
            expect(msgs.some(m => m.includes("Chorus"))).toBe(true);
            expect(msgs.some(m => m.includes("metaData"))).toBe(false);
            expect(msgs.some(m => m.includes("projectData"))).toBe(false);
        });

        test("shows 'Sync Pending' badge on offline draft commits", () => {
            gitDropdown._renderHistoryPanel([
                {
                    sha: null,
                    message: "Offline save",
                    date: "2026-10-25T10:00:00Z",
                    _pending: true
                },
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" }
            ]);

            const badges = document.querySelectorAll(".git-tt-sync-pending-badge");
            expect(badges.length).toBe(1);
            expect(badges[0].textContent).toContain("Sync Pending");
        });

        test("shows 'Latest' badge on the first non-pending commit", () => {
            gitDropdown._renderHistoryPanel([
                {
                    sha: null,
                    message: "Offline save",
                    date: "2026-10-25T10:00:00Z",
                    _pending: true
                },
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" }
            ]);

            const badges = document.querySelectorAll(".git-tt-latest-badge");
            expect(badges.length).toBe(1);
            expect(badges[0].textContent).toBe("Latest");
        });

        test("alternates stops between left and right sides", () => {
            gitDropdown._renderHistoryPanel([
                { sha: "sha-1", message: "Chorus", date: "2026-10-24T10:00:00Z" },
                { sha: "sha-2", message: "Verse", date: "2026-10-23T10:00:00Z" },
                { sha: "sha-3", message: "Intro", date: "2026-10-22T10:00:00Z" }
            ]);

            const stops = document.querySelectorAll(".git-tt-stop");
            expect(stops[0].classList.contains("right")).toBe(true);
            expect(stops[1].classList.contains("left")).toBe(true);
            expect(stops[2].classList.contains("right")).toBe(true);
        });
    });

    describe("Git dialog and toast translations", () => {
        const identity = global._;
        let toast;

        beforeEach(() => {
            global._ = text => `[${text}]`;
            toast = jest.spyOn(gitDropdown, "_showToast").mockImplementation(() => {});
        });

        afterEach(() => {
            global._ = identity;
            document.querySelectorAll(".mb-system-dialog").forEach(el => el.remove());
        });

        const syncComplete = synced =>
            window.dispatchEvent(
                new MessageEvent("message", {
                    data: { type: "MB_SYNC_COMPLETE", synced },
                    origin: window.location.origin,
                    source: mockIframe.contentWindow
                })
            );

        test("the default name for a saved moment goes through _()", async () => {
            window.MBDialog.prompt.mockResolvedValueOnce(null);
            localStorage.setItem("mbGitRepoName", "my-song");

            await gitDropdown._showCommitFlow();

            const { defaultValue } = window.MBDialog.prompt.mock.calls[0][0];
            expect(defaultValue).toMatch(/^\[Saved at .+ on .+\]$/);
            expect(defaultValue).not.toMatch(/%[12s]/);
        });

        test("a translation can put the date before the time", async () => {
            global._ = () => "%2, %1";
            jest.spyOn(Date.prototype, "toLocaleTimeString").mockReturnValue("TIME");
            jest.spyOn(Date.prototype, "toLocaleDateString").mockReturnValue("DATE");

            try {
                expect(gitDropdown._defaultCommitMessage()).toBe("DATE, TIME");

                global._ = () => "%2, %1 / %1";
                expect(gitDropdown._defaultCommitMessage()).toBe("DATE, TIME / TIME");
            } finally {
                Date.prototype.toLocaleTimeString.mockRestore();
                Date.prototype.toLocaleDateString.mockRestore();
            }
        });

        test("the track my project dialog goes through _()", async () => {
            window.MBDialog.prompt.mockResolvedValueOnce(null);

            await gitDropdown._showCreateFlow();

            expect(window.MBDialog.prompt).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "[Track My Project]",
                    message: "[Give your project a name so you can find it later!]",
                    okText: "[Next]",
                    cancelText: "[Cancel]"
                })
            );
        });

        test("the toolbar tooltip keeps the project name as typed", () => {
            localStorage.setItem("mbGitRepoName", "rock-roll");
            localStorage.setItem("mbGitDisplayName", "Rock $& Roll");

            gitDropdown._syncMenuState();

            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "[My project: Rock $& Roll]"
            );
        });

        test("the synced toast has a singular and a plural", () => {
            syncComplete(1);
            syncComplete(3);

            expect(toast).toHaveBeenCalledWith("[1 offline save synced to GitHub] ✔", "success");
            expect(toast).toHaveBeenCalledWith("[3 offline saves synced to GitHub] ✔", "success");
        });

        test("a failed offline setup still shows a translated toast", async () => {
            global.fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
            jest.spyOn(gitDropdown, "_waitForMessage").mockRejectedValue(new Error("Timeout"));
            jest.spyOn(console, "warn").mockImplementation(() => {});

            await gitDropdown._doCreate("drum-beat", "Drum Beat", "");

            expect(toast).toHaveBeenCalledWith(
                "[Offline setup timed out — please try again.]",
                "error"
            );
        });

        test("an offline save error is filled into the translated toast", async () => {
            jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
                success: false,
                error: "DISK_FULL"
            });

            await gitDropdown._saveOfflineDraft("drum-beat", "", [], "Beat", "drums");

            expect(toast).toHaveBeenCalledWith("[Offline save failed — DISK_FULL]", "error");
        });

        test("the unsaved changes dialog goes through _()", () => {
            gitDropdown._showUnsavedGuard(jest.fn(), jest.fn());

            const dialog = document.querySelector(".git-system-dialog");
            expect(dialog.querySelector(".wftTitle").textContent).toBe(
                "[You Have Unsaved Changes]"
            );
            expect([...dialog.querySelectorAll("button")].map(b => b.textContent)).toEqual([
                "[Mark a moment first, then go back]",
                "[Go back without saving changes]",
                "[Keep editing]"
            ]);
        });

        test("uses MBDialog design tokens for system dialog surfaces", () => {
            const { overlay, frame, widget, cleanup } = gitDropdown._buildSystemDialog(
                "You Have Unsaved Changes"
            );

            expect(overlay.style.backgroundColor).toBe("var(--color-overlay-backdrop)");
            expect(frame.style.backgroundColor).toBe("var(--color-widget-frame-bg)");
            expect(frame.style.borderColor).toBe("var(--color-widget-frame-border)");
            expect(widget.style.backgroundColor).toBe("var(--color-panel-bg)");
            expect(widget.style.color).toBe("var(--color-text-primary)");

            cleanup();
        });

        test("going back shows the translated start point name", async () => {
            await gitDropdown._restoreCommit({
                sha: null,
                message: "Add metaData.json",
                projectData: []
            });

            expect(toast).toHaveBeenCalledWith('[Traveled back to: "[Start point]"] ✔', "success");
        });

        const quiet = () => {
            jest.spyOn(console, "warn").mockImplementation(() => {});
            jest.spyOn(console, "error").mockImplementation(() => {});
        };

        const withoutPlanet = () => {
            const lookup = document.getElementById.getMockImplementation();
            document.getElementById.mockImplementation(id =>
                id === "planet-iframe" ? null : lookup(id)
            );
        };

        test("a failed local save shows a translated toast and stops", async () => {
            mockActivity.saveLocally.mockRejectedValue(new Error("Storage unavailable"));

            await gitDropdown._doCreate("drum-beat", "Drum Beat", "");

            expect(toast).toHaveBeenCalledWith(
                "[Could not save your project. Please try again.]",
                "error"
            );
            expect(global.fetch).not.toHaveBeenCalled();
            expect(mockIframe.contentWindow.postMessage).not.toHaveBeenCalled();
        });

        test("the already tracking alert fills in the project name", async () => {
            localStorage.setItem("mbGitRepoName", "drum-beat");

            await gitDropdown._showCreateFlow();

            expect(window.MBDialog.alert).toHaveBeenCalledWith(
                expect.stringContaining('[You are already tracking a project called "Drum Beat".'),
                "[Your Project is Tracked]"
            );
        });

        test("the already tracking alert shows the name the user typed", async () => {
            localStorage.setItem("mbGitRepoName", "my-music-project-lz3k-ab12");
            localStorage.setItem("mbGitDisplayName", "私の曲");

            await gitDropdown._showCreateFlow();

            expect(window.MBDialog.alert).toHaveBeenCalledWith(
                expect.stringContaining('called "私の曲".'),
                "[Your Project is Tracked]"
            );
        });

        test("the not tracking yet alerts go through _()", async () => {
            await gitDropdown._showCommitFlow();
            await gitDropdown._showHistoryPanel();

            expect(window.MBDialog.alert).toHaveBeenCalledTimes(2);
            expect(window.MBDialog.alert).toHaveBeenNthCalledWith(
                1,
                '[Start tracking your project first by clicking "Track my project".]',
                "[Not Tracking Yet]"
            );
            expect(window.MBDialog.alert).toHaveBeenNthCalledWith(
                2,
                '[Start tracking your project first by clicking "Track my project".]',
                "[Not Tracking Yet]"
            );
        });

        describe.each([
            ["offline", () => jest.spyOn(gitDropdown, "_isOffline").mockReturnValue(true)],
            ["after the network drops", () => global.fetch.mockRejectedValueOnce(new TypeError())]
        ])("starting tracking %s", (when, goOffline) => {
            beforeEach(() => {
                quiet();
                goOffline();
            });

            test("without the planet frame shows a translated toast", async () => {
                withoutPlanet();

                await gitDropdown._doCreate("drum-beat", "Drum Beat", "");

                expect(toast).toHaveBeenCalledWith(
                    "[Could not start tracking — planet frame unavailable.]",
                    "error"
                );
            });

            test("fills the error into the translated toast", async () => {
                jest.spyOn(gitDropdown, "_waitForMessage")
                    .mockResolvedValueOnce({ success: false, error: "QUOTA" })
                    .mockResolvedValueOnce({ success: false });

                await gitDropdown._doCreate("drum-beat", "Drum Beat", "");
                if (when === "after the network drops") {
                    global.fetch.mockRejectedValueOnce(new TypeError());
                }
                await gitDropdown._doCreate("drum-beat", "Drum Beat", "");

                expect(toast).toHaveBeenCalledWith("[Could not start tracking — QUOTA]", "error");
                expect(toast).toHaveBeenCalledWith(
                    "[Could not start tracking — [unknown error]]",
                    "error"
                );
            });

            test("shows a translated toast when the setup times out", async () => {
                jest.spyOn(gitDropdown, "_waitForMessage").mockRejectedValue(new Error("Timeout"));

                await gitDropdown._doCreate("drum-beat", "Drum Beat", "");

                expect(toast).toHaveBeenCalledWith(
                    "[Offline setup timed out — please try again.]",
                    "error"
                );
            });
        });

        test("a server error while starting tracking shows a translated toast", async () => {
            quiet();
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 500,
                json: () => Promise.resolve({ message: "Internal error" })
            });

            await gitDropdown._doCreate("drum-beat", "Drum Beat", "");

            expect(toast).toHaveBeenCalledWith(
                "[Could not start tracking — the server returned an error.]",
                "error"
            );
        });

        test("offline save errors show translated toasts", async () => {
            quiet();
            jest.spyOn(gitDropdown, "_waitForMessage")
                .mockResolvedValueOnce({ success: false, error: "NO_REPO_WHILE_OFFLINE" })
                .mockRejectedValueOnce(new Error("Timeout"));

            await gitDropdown._saveOfflineDraft("drum-beat", "", [], "Beat", "drums");
            await gitDropdown._saveOfflineDraft("drum-beat", "", [], "Beat", "drums");

            expect(toast).toHaveBeenCalledWith(
                "[Start tracking your project first (while online), then you can save offline.]",
                "error"
            );
            expect(toast).toHaveBeenCalledWith(
                "[Offline save timed out — please try again.]",
                "error"
            );
        });

        test("a failed restore shows a translated toast", async () => {
            quiet();
            jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({ data: [] });

            await gitDropdown._restoreCommit({ sha: null, message: "Chorus" });

            expect(toast).toHaveBeenCalledWith(
                "[Could not travel back to that version. Try again.]",
                "error"
            );
        });

        test("commits with no message get a translated name", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve([{ sha: "beat-sha" }])
            });

            gitDropdown._prefetchCommits("drum-beat");

            expect((await gitDropdown._prefetchPromise)[0].message).toBe("[Saved moment]");
        });

        test("a pending draft with no message gets a translated name", async () => {
            jest.spyOn(gitDropdown, "_getRepoName").mockReturnValue("drum-beat");
            gitDropdown._prefetchRepo = "drum-beat";
            gitDropdown._prefetchPromise = Promise.resolve([]);
            jest.spyOn(gitDropdown, "_waitForMessage").mockResolvedValue({
                data: [{ status: "pending", draftId: "draft-1", date: "2026-10-24T10:00:00Z" }]
            });

            await gitDropdown._showHistoryPanel();

            expect(document.querySelector(".git-tt-frame").textContent).toContain("[Offline save]");
            gitDropdown._closeHistoryPanel();
        });
    });

    describe("Unavailable storage", () => {
        beforeEach(() => {
            jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });
            jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });
            jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });
            jest.spyOn(console, "warn").mockImplementation(() => {});
            gitDropdown._prefetchCommits = jest.fn();
        });

        test("applies the git state and refreshes the menu when the store is full", () => {
            expect(() => gitDropdown._applyGitState("my-repo", "key-1", "My Repo")).not.toThrow();

            expect(gitDropdown._getRepoName()).toBe("my-repo");
            expect(gitDropdown._getHashedKey()).toBe("key-1");
            expect(mockItemCreate.style.display).toBe("none");
            expect(mockItemCommit.style.display).toBe("list-item");
            expect(mockItemHistory.style.display).toBe("list-item");
            expect(mockBtn.setAttribute).toHaveBeenCalledWith(
                "data-tooltip",
                "My project: My Repo"
            );
            expect(gitDropdown._prefetchCommits).toHaveBeenCalled();
        });

        test("reads fall back to empty values when the store cannot be read", () => {
            expect(gitDropdown._getRepoName()).toBe("");
            expect(gitDropdown._getHashedKey()).toBe("");
            expect(gitDropdown._getLastSavedHash()).toBe("");
        });

        test("clears a new project and stores a hash without throwing", () => {
            gitDropdown._applyGitState("my-repo", "key-1", "My Repo");

            expect(() => gitDropdown.clearForNewProject()).not.toThrow();
            expect(gitDropdown._getRepoName()).toBe("");
            expect(mockItemCreate.style.display).toBe("list-item");
            expect(mockItemCommit.style.display).toBe("none");
            expect(mockItemHistory.style.display).toBe("none");

            expect(() => gitDropdown._setLastSavedHash("hash-1")).not.toThrow();
            expect(gitDropdown._getLastSavedHash()).toBe("hash-1");
        });

        test("MB_GIT_STATE and MB_NEW_PROJECT keep the menu usable when storage throws", () => {
            expect(() => {
                window.dispatchEvent(
                    new MessageEvent("message", {
                        data: {
                            type: "MB_GIT_STATE",
                            repoName: "planet-project-xyz",
                            hashedKey: "planet-key-xyz",
                            projectName: "Planet Project",
                            projectId: "p99"
                        },
                        origin: window.location.origin,
                        source: mockIframe.contentWindow
                    })
                );
            }).not.toThrow();

            expect(gitDropdown._getRepoName()).toBe("planet-project-xyz");
            expect(mockItemCommit.style.display).toBe("list-item");
            expect(mockItemHistory.style.display).toBe("list-item");

            expect(() => {
                window.dispatchEvent(
                    new MessageEvent("message", {
                        data: {
                            type: "MB_NEW_PROJECT"
                        },
                        origin: window.location.origin,
                        source: mockIframe.contentWindow
                    })
                );
            }).not.toThrow();

            expect(gitDropdown._getRepoName()).toBe("");
            expect(mockItemCreate.style.display).toBe("list-item");
            expect(mockItemCommit.style.display).toBe("none");
        });
    });

    describe("Quota-exceeded writes", () => {
        beforeEach(() => {
            jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });
            jest.spyOn(console, "warn").mockImplementation(() => {});
            gitDropdown._prefetchCommits = jest.fn();
        });

        test("a failed persist is the repo the menu shows", () => {
            expect(() => gitDropdown._applyGitState("my-repo", "key-1", "My Repo")).not.toThrow();

            expect(gitDropdown._getRepoName()).toBe("my-repo");
            expect(gitDropdown._getHashedKey()).toBe("key-1");
            expect(localStorage.getItem("mbGitRepoName")).toBeNull();
            expect(mockItemCreate.style.display).toBe("none");
            expect(mockItemCommit.style.display).toBe("list-item");
            expect(mockItemHistory.style.display).toBe("list-item");
        });

        test("a failed switch shows the repo we tried to store", () => {
            Storage.prototype.setItem.mockRestore();
            localStorage.setItem("mbGitRepoName", "old-repo");
            expect(gitDropdown._getRepoName()).toBe("old-repo");
            jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });

            expect(() => gitDropdown._applyGitState("new-repo", "key-2", "New Repo")).not.toThrow();

            expect(gitDropdown._getRepoName()).toBe("new-repo");
            expect(localStorage.getItem("mbGitRepoName")).toBe("old-repo");
            expect(mockItemCommit.style.display).toBe("list-item");
            expect(mockItemCreate.style.display).toBe("none");
        });

        test("a second menu keeps a value storage rejected", () => {
            gitDropdown._applyGitState("kept-repo", "key-kept", "Kept");

            const second = new GitDropdownUI();
            second.init(mockActivity);

            expect(second._getRepoName()).toBe("kept-repo");
            expect(mockItemCommit.style.display).toBe("list-item");
        });

        test("a repo written straight to localStorage is the next read", () => {
            Storage.prototype.setItem.mockRestore();
            gitDropdown._applyGitState("repo-a", "key-a", "Project A");
            expect(gitDropdown._getRepoName()).toBe("repo-a");

            localStorage.setItem("mbGitRepoName", "repo-b");

            expect(gitDropdown._getRepoName()).toBe("repo-b");
        });

        test("a later persisted project replaces a rejected in-memory write", () => {
            gitDropdown._applyGitState("fallback", "key-a", "Fallback");
            expect(gitDropdown._getRepoName()).toBe("fallback");

            Storage.prototype.setItem.mockRestore();
            localStorage.setItem("mbGitRepoName", "persisted");

            expect(gitDropdown._getRepoName()).toBe("persisted");
        });
    });
});
