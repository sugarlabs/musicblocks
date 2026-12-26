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

// Mock NetworkMonitor before requiring OfflineCommitManager
class MockNetworkMonitor {
    constructor(onOnline, onOffline) {
        this.onOnline = onOnline;
        this.onOffline = onOffline;
        this.isOnline = true;
    }
    destroy() {}
}
global.NetworkMonitor = MockNetworkMonitor;

const OfflineCommitManager = require("../OfflineCommitManager");
const ProjectStorage = require("../ProjectStorage");

describe("OfflineCommitManager", () => {
    let storage;
    let server;
    let manager;
    let postedMessages;

    beforeEach(() => {
        postedMessages = [];
        const mockPostMessage = jest.fn(msg => postedMessages.push(msg));
        global.window.parent = {
            postMessage: mockPostMessage
        };

        storage = {
            data: {
                Projects: {
                    p1: {
                        ProjectName: "My Jazz Project",
                        ProjectData: { blocks: ["sample1"] },
                        GitRepoData: {
                            repoName: "my-jazz-project-12345678",
                            hashedKey: "hashed-key-p1"
                        },
                        commitDrafts: [],
                        cachedCommits: [],
                        pendingRepoCreation: null
                    }
                }
            },
            dataLoaded: Promise.resolve(),
            addCommitDraft: jest.fn(async (id, draft) => {
                const proj = storage.data.Projects[id];
                if (!proj) return false;
                if (!proj.commitDrafts) proj.commitDrafts = [];
                const pending = proj.commitDrafts.filter(d => d.status === "pending").length;
                if (pending >= 5) return false;
                proj.commitDrafts.push(draft);
                return true;
            }),
            setPendingRepoCreation: jest.fn(async (id, details) => {
                storage.data.Projects[id].pendingRepoCreation = {
                    ...details,
                    status: "pending"
                };
            }),
            clearPendingRepoCreation: jest.fn(async id => {
                if (storage.data.Projects[id]) {
                    storage.data.Projects[id].pendingRepoCreation = null;
                }
            }),
            addGitRepoData: jest.fn(async (id, repoName, desc, tags, key) => {
                storage.data.Projects[id].GitRepoData = {
                    repoName,
                    description: desc,
                    tags,
                    hashedKey: key
                };
            }),
            getCachedCommits: jest.fn(id => storage.data.Projects[id]?.cachedCommits || []),
            setCachedCommits: jest.fn(async (id, commits) => {
                storage.data.Projects[id].cachedCommits = commits.slice(0, 3);
            }),
            updateDraftStatus: jest.fn(async (id, draftId, status, sha) => {
                const draft = (storage.data.Projects[id]?.commitDrafts || []).find(
                    d => d.id === draftId
                );
                if (draft) {
                    draft.status = status;
                    if (sha) draft.sha = sha;
                }
            }),
            removeSyncedDrafts: jest.fn(async (id, commits) =>
                ProjectStorage.prototype.removeSyncedDrafts.call(storage, id, commits)
            ),
            save: jest.fn(async () => {})
        };

        server = {
            addProject: jest.fn(),
            editProject: jest.fn(),
            getCommitHistory: jest.fn()
        };

        manager = new OfflineCommitManager(storage, server);
    });

    afterEach(() => {
        manager.destroy();
    });

    describe("Naming and UUID helpers", () => {
        test("_buildRepoName sanitizes names and adds a unique suffix", () => {
            const name1 = manager._buildRepoName("My Cool Song! (v1.0)");
            expect(name1).toMatch(/^My-Cool-Song-v1.0-[0-9a-f]{8}$/);

            const name2 = manager._buildRepoName("");
            expect(name2).toMatch(/^untitled-[0-9a-f]{8}$/);
        });

        test("_uuid returns a valid v4 UUID string", () => {
            const id = manager._uuid();
            expect(typeof id).toBe("string");
            expect(id.length).toBe(36);
            expect(id).toMatch(
                /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
            );
        });
    });

    describe("Draft Saving & 5-Draft Cap", () => {
        test("keeps new drafts local when recovered operations await approval", async () => {
            storage.data.Projects.p1.recoveredPendingOperations = true;
            await expect(manager.saveDraft("p1", "song", "edit")).resolves.toEqual({
                saved: true,
                reason: "RECOVERED_OPERATIONS_PAUSED"
            });
            await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
                success: false,
                error: "RECOVERED_OPERATIONS_PAUSED"
            });
            expect(server.editProject).not.toHaveBeenCalled();
        });
        test("saveDraft successfully saves when under the 5-draft cap", async () => {
            const res = await manager.saveDraft("p1", { note: "C4" }, "first offline edit");

            expect(res.saved).toBe(true);
            expect(storage.addCommitDraft).toHaveBeenCalledWith(
                "p1",
                expect.objectContaining({
                    message: "first offline edit",
                    data: { note: "C4" },
                    status: "pending",
                    sha: null
                })
            );
            expect(storage.data.Projects.p1.commitDrafts.length).toBe(1);
        });

        test("saveDraft enforces the 5-draft cap and rejects when full", async () => {
            // Fill up with 5 drafts
            for (let i = 1; i <= 5; i++) {
                storage.data.Projects.p1.commitDrafts.push({
                    id: `draft-${i}`,
                    message: `Draft ${i}`,
                    status: "pending",
                    timestamp: Date.now() + i
                });
            }

            const res = await manager.saveDraft("p1", { note: "D4" }, "6th draft");

            expect(res.saved).toBe(false);
            expect(res.reason).toBe("cap");
            expect(storage.data.Projects.p1.commitDrafts.length).toBe(5);
        });
    });

    describe("Reconnect handling", () => {
        test("calls the reconnect callback when NetworkMonitor reports online", () => {
            const onReconnect = jest.fn();

            manager.destroy();
            manager = new OfflineCommitManager(storage, server, onReconnect);

            manager._monitor.onOnline();

            expect(onReconnect).toHaveBeenCalledTimes(1);
        });

        test("continues reconnect handling when the reconnect callback throws", () => {
            const error = new Error("reconnect failed");
            const onReconnect = jest.fn(() => {
                throw error;
            });

            const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

            manager.destroy();
            manager = new OfflineCommitManager(storage, server, onReconnect);

            const onlineSpy = jest.spyOn(manager, "_onOnline").mockImplementation(() => {});

            manager._monitor.onOnline();

            expect(onReconnect).toHaveBeenCalledTimes(1);
            expect(warnSpy).toHaveBeenCalledWith(
                "[OfflineCommitManager] Reconnect handler failed:",
                error
            );
            expect(onlineSpy).toHaveBeenCalledTimes(1);

            warnSpy.mockRestore();
        });
    });

    describe("Offline Repo Creation", () => {
        test("queueRepoCreation stores pendingRepoCreation and assigns placeholder GitRepoData", async () => {
            storage.data.Projects.p2 = {
                ProjectName: "Brand New Track",
                ProjectData: {},
                commitDrafts: []
            };

            const details = {
                projectName: "Brand New Track",
                description: "Beats",
                tags: ["music", "jazz"],
                creatorName: "Student A",
                thumbnail: "data:image/png;base64,abc"
            };

            const res = await manager.queueRepoCreation("p2", details);

            expect(res.success).toBe(true);
            expect(res.offline).toBe(true);
            expect(res.repository).toMatch(/^Brand-New-Track-[0-9a-f]{8}$/);

            expect(storage.setPendingRepoCreation).toHaveBeenCalledWith(
                "p2",
                expect.objectContaining({
                    projectName: "Brand New Track",
                    repoName: res.repository
                })
            );

            expect(storage.addGitRepoData).toHaveBeenCalledWith(
                "p2",
                res.repository,
                "Beats",
                ["music", "jazz"],
                ""
            );
        });
    });

    describe("Syncing Pending Commits", () => {
        test("keeps an edit paused when saving the user's retry decision fails", async () => {
            await manager.saveDraft("p1", "blocks", "save");
            const draft = storage.data.Projects.p1.commitDrafts[0];
            draft.replayUnconfirmed = true;
            storage.save.mockRejectedValueOnce(new Error("quota"));
            await expect(manager.resolveUnconfirmedOperation("p1", draft, "retry")).rejects.toThrow(
                "quota"
            );
            expect(draft).toMatchObject({ status: "pending", replayUnconfirmed: true });
            expect(server.editProject).not.toHaveBeenCalled();
        });

        test("stops before uploading when the replay marker cannot be committed", async () => {
            await manager.saveDraft("p1", "blocks", "save");
            storage.setReplayInFlight = jest.fn().mockResolvedValue(false);
            await expect(manager.syncPending("p1")).resolves.toMatchObject({
                error: "project_changed"
            });
            expect(server.editProject).not.toHaveBeenCalled();
        });
        test("does not send an edit when its project is deleted during marker persistence", async () => {
            await manager.saveDraft("p1", "draft", "save");
            storage.setReplayInFlight = jest.fn(async () => {
                delete storage.data.Projects.p1;
                return true;
            });
            await expect(manager.syncPending("p1")).resolves.toMatchObject({
                error: "project_changed",
                synced: 0
            });
            expect(server.editProject).not.toHaveBeenCalled();
        });

        test("keeps an uncertain creation paused until the user chooses a new repository", async () => {
            const project = storage.data.Projects.p1;
            project.GitRepoData = { repoName: "original", hashedKey: "" };
            const pending = { status: "pending", repoName: "original", projectName: "Jazz" };
            project.pendingRepoCreation = pending;
            storage.recordReplayOutcome = jest.fn(async (id, operation, outcome) => {
                expect(operation).toBe(project.pendingRepoCreation);
                if (outcome.creationUnconfirmed) operation.creationUnconfirmed = true;
                return true;
            });
            server.addProject.mockImplementation((payload, callback) => {
                expect(project.pendingRepoCreation.creationUnconfirmed).toBe(true);
                callback({ success: false, error: "CREATE_UNCONFIRMED" });
            });
            await manager._createPendingRepo("p1", pending);
            await manager._createPendingRepo("p1", pending);
            expect(server.addProject).toHaveBeenCalledTimes(1);

            jest.spyOn(manager, "triggerSync").mockResolvedValue();
            storage.save.mockRejectedValueOnce(new Error("quota"));
            await expect(
                manager.resolveUnconfirmedOperation("p1", pending, "retry")
            ).rejects.toThrow("quota");
            expect(project.pendingRepoCreation).toBe(pending);
            expect(project.GitRepoData.repoName).toBe("original");
            await expect(manager.resolveUnconfirmedOperation("p1", pending, "retry")).resolves.toBe(
                true
            );
            expect(project.pendingRepoCreation.repoName).not.toBe("original");
            expect(project.pendingRepoCreation.creationUnconfirmed).toBeUndefined();
            expect(manager.triggerSync).toHaveBeenCalledTimes(1);
        });
        test("skips a draft another tab acknowledged and revalidates the next draft", async () => {
            await manager.saveDraft("p1", "first", "older");
            await manager.saveDraft("p1", "second", "newer");
            storage.isCurrentLibrary = jest.fn().mockResolvedValue(false);
            storage.getPersistedReplayState = jest
                .fn()
                .mockResolvedValueOnce({ status: "synced", sha: "first-sha" })
                .mockResolvedValueOnce({ status: "pending" });
            server.editProject.mockImplementation((repo, key, data, message, callback) =>
                callback({ success: true })
            );
            await expect(manager.syncPending("p1")).resolves.toEqual({ success: true, synced: 1 });
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(server.editProject.mock.calls[0][2]).toBe("second");
        });
        test("persists the user's resolution before resuming an unconfirmed edit", async () => {
            await manager.saveDraft("p1", "draft", "save");
            const draft = storage.data.Projects.p1.commitDrafts[0];
            draft.replayUnconfirmed = true;
            jest.spyOn(manager, "triggerSync").mockImplementation(async () => {
                expect(storage.save).toHaveBeenCalled();
                expect(draft.status).toBe("synced");
                expect(draft.replayUnconfirmed).toBeUndefined();
            });

            await expect(manager.resolveUnconfirmedOperation("p1", draft, "synced")).resolves.toBe(
                true
            );
            expect(manager.triggerSync).toHaveBeenCalledTimes(1);
            expect(server.editProject).not.toHaveBeenCalled();
        });
        test("does not replay the same edit after a timed-out upload", async () => {
            await manager.saveDraft("p1", "first", "save");
            const update = storage.updateDraftStatus.getMockImplementation();
            storage.updateDraftStatus.mockImplementation(
                async (id, draftId, status, sha, flags) => {
                    await update(id, draftId, status, sha);
                    Object.assign(storage.data.Projects[id].commitDrafts[0], flags);
                }
            );
            server.editProject.mockImplementationOnce((repo, key, data, message, callback) =>
                callback({ success: false, error: "EDIT_UNCONFIRMED" })
            );

            await expect(manager.syncPending("p1")).resolves.toMatchObject({
                error: "EDIT_UNCONFIRMED"
            });
            await expect(manager.syncPending("p1")).resolves.toMatchObject({
                error: "EDIT_UNCONFIRMED"
            });
            expect(server.editProject).toHaveBeenCalledTimes(1);
        });
        test("does not send the rest of a batch after its project is deleted", async () => {
            await manager.saveDraft("p1", "first", "older");
            await manager.saveDraft("p1", "second", "newer");
            server.editProject.mockImplementationOnce((repo, key, data, message, callback) => {
                delete storage.data.Projects.p1;
                callback({ success: true });
            });

            await expect(manager.syncPending("p1")).resolves.toMatchObject({
                success: false,
                synced: 1,
                error: "project_changed"
            });
            expect(server.editProject).toHaveBeenCalledTimes(1);
        });

        test("preserves the final acknowledgement when another tab changes storage", async () => {
            await manager.saveDraft("p1", "first", "save");
            storage.isCurrentLibrary = jest
                .fn()
                .mockResolvedValueOnce(true)
                .mockResolvedValue(false);
            server.editProject.mockImplementationOnce((repo, key, data, message, callback) =>
                callback({ success: true })
            );

            await expect(manager.syncPending("p1")).resolves.toEqual({
                success: true,
                synced: 1
            });
            expect(server.getCommitHistory).not.toHaveBeenCalled();
        });

        test("syncPending pushes all pending drafts sequentially oldest-first", async () => {
            const draft1 = {
                id: "d1",
                message: "Added chords",
                data: { step: 1 },
                timestamp: 1000,
                status: "pending"
            };
            const draft2 = {
                id: "d2",
                message: "Added drums",
                data: { step: 2 },
                timestamp: 2000,
                status: "pending"
            };
            storage.data.Projects.p1.commitDrafts = [draft2, draft1]; // out of order

            server.editProject.mockImplementation((repo, key, data, msg, cb) => {
                if (msg === "Added chords") {
                    cb({ success: true, sha: "sha-chords-1" });
                } else if (msg === "Added drums") {
                    cb({ success: true, sha: "sha-drums-2" });
                }
            });

            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({
                    success: true,
                    data: [
                        { sha: "sha-drums-2", message: "Added drums", date: "2026-08-18" },
                        { sha: "sha-chords-1", message: "Added chords", date: "2026-08-18" }
                    ]
                });
            });

            const result = await manager.syncPending(
                "p1",
                "my-jazz-project-12345678",
                "hashed-key-p1"
            );

            expect(result.success).toBe(true);
            expect(result.synced).toBe(2);

            expect(server.editProject).toHaveBeenCalledTimes(2);
            expect(server.editProject.mock.calls[0][3]).toBe("Added chords"); // oldest first
            expect(server.editProject.mock.calls[1][3]).toBe("Added drums");

            expect(storage.updateDraftStatus).toHaveBeenCalledWith(
                "p1",
                "d1",
                "synced",
                "sha-chords-1"
            );
            expect(storage.updateDraftStatus).toHaveBeenCalledWith(
                "p1",
                "d2",
                "synced",
                "sha-drums-2"
            );
        });

        test("syncPending halts on first failure without corrupting remaining drafts", async () => {
            const draft1 = {
                id: "d1",
                message: "Added chords",
                data: { step: 1 },
                timestamp: 1000,
                status: "pending"
            };
            const draft2 = {
                id: "d2",
                message: "Added drums",
                data: { step: 2 },
                timestamp: 2000,
                status: "pending"
            };
            storage.data.Projects.p1.commitDrafts = [draft1, draft2];

            server.editProject.mockImplementation((repo, key, data, msg, cb) => {
                if (msg === "Added chords") {
                    cb({ success: false, error: "Network timeout" });
                }
            });

            const result = await manager.syncPending(
                "p1",
                "my-jazz-project-12345678",
                "hashed-key-p1"
            );

            expect(result.success).toBe(false);
            expect(result.synced).toBe(0);
            expect(result.error).toBe("Network timeout");
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(storage.updateDraftStatus).not.toHaveBeenCalled();
        });

        test("syncPending prevents concurrent syncs on the same project", async () => {
            manager._syncingProjects.p1 = true;

            const res = await manager.syncPending(
                "p1",
                "my-jazz-project-12345678",
                "hashed-key-p1"
            );

            expect(res.success).toBe(false);
            expect(res.error).toBe("sync_in_progress");
            expect(server.editProject).not.toHaveBeenCalled();
        });
    });

    describe("Automatic On-Reconnect Sync (_onOnline)", () => {
        test("does not create a repository if the project disappears during the marker write", async () => {
            const pending = { status: "pending", repoName: "deleted" };
            storage.data.Projects.p1.pendingRepoCreation = pending;
            storage.recordReplayOutcome = jest.fn(async () => {
                delete storage.data.Projects.p1;
                return true;
            });
            await expect(manager._createPendingRepo("p1", pending)).resolves.toEqual({
                success: false,
                synced: 0
            });
            expect(server.addProject).not.toHaveBeenCalled();
        });

        test("continues the sweep after a project is removed during the freshness read", async () => {
            const first = storage.data.Projects.p1;
            first.pendingRepoCreation = { status: "pending", repoName: "deleted" };
            storage.data.Projects.p2 = {
                ...first,
                pendingRepoCreation: { status: "pending", repoName: "remaining" }
            };
            storage.isCurrentLibrary = jest
                .fn()
                .mockResolvedValueOnce(true)
                .mockImplementationOnce(async () => {
                    delete storage.data.Projects.p1;
                    return true;
                })
                .mockResolvedValue(true);
            server.addProject.mockImplementation((payload, callback) =>
                callback({ success: false })
            );

            await manager._replayProjects();
            expect(server.addProject).toHaveBeenCalledTimes(1);
            expect(JSON.parse(server.addProject.mock.calls[0][0]).repoName).toBe("remaining");
        });
        test("does not replay recovered drafts or create recovered repositories without review", async () => {
            const pending = { status: "pending", repoName: "repo", projectName: "Song" };
            storage.data.Projects.p1.pendingRepoCreation = pending;
            storage.data.Projects.p1.commitDrafts = [
                { id: "d", status: "pending", data: "old", timestamp: 1 }
            ];
            storage.data.Projects.p1.recoveredPendingOperations = true;
            const creation = await manager._createPendingRepo("p1", pending);
            const sync = await manager.syncPending("p1", "repo", "key");
            expect(creation).toMatchObject({
                success: false,
                error: "RECOVERED_OPERATIONS_PAUSED"
            });
            expect(sync).toMatchObject({ success: false, error: "RECOVERED_OPERATIONS_PAUSED" });
            expect(server.addProject).not.toHaveBeenCalled();
            expect(server.editProject).not.toHaveBeenCalled();
            expect(storage.data.Projects.p1.commitDrafts[0].data).toBe("old");
        });

        test("leaves both pending creations intact when connectivity drops during replay", async () => {
            const projects = storage.data.Projects;
            const first = { status: "pending", repoName: "first" };
            const second = { status: "pending", repoName: "second" };
            projects.p1.pendingRepoCreation = first;
            projects.p2 = { pendingRepoCreation: second, commitDrafts: [] };
            server.addProject.mockImplementation((payload, callback) => {
                manager._monitor.isOnline = false;
                callback({ success: true, offline: true, repository: "placeholder" });
            });

            await manager._onOnline();
            expect(server.addProject).toHaveBeenCalledTimes(1);
            expect(server.addProject).toHaveBeenCalledWith(
                expect.any(String),
                expect.any(Function),
                true,
                true
            );
            expect(projects.p1.pendingRepoCreation).toBe(first);
            expect(projects.p2.pendingRepoCreation).toBe(second);
            expect(storage.addGitRepoData).not.toHaveBeenCalled();
        });

        test("notifies only after queued commits actually sync", async () => {
            const onSyncComplete = jest.fn();

            manager.destroy();
            manager = new OfflineCommitManager(storage, server, null, onSyncComplete);

            await manager._onOnline();

            expect(onSyncComplete).not.toHaveBeenCalled();

            storage.data.Projects.p1.commitDrafts = [{ status: "pending" }];

            let complete;

            jest.spyOn(manager, "syncPending").mockImplementation(
                () =>
                    new Promise(resolve => {
                        complete = resolve;
                    })
            );

            const pending = manager._onOnline();

            expect(onSyncComplete).not.toHaveBeenCalled();

            complete({ success: true, synced: 1 });

            await pending;

            expect(onSyncComplete).toHaveBeenCalledTimes(1);
        });

        test("runs another sweep for a draft queued during replay", async () => {
            await manager.saveDraft("p1", "older blocks", "Older save");
            let finishFirstUpload;
            server.editProject
                .mockImplementationOnce((_repo, _key, _data, _message, done) => {
                    finishFirstUpload = done;
                })
                .mockImplementation((_repo, _key, _data, _message, done) =>
                    done({ success: true, sha: "newer" })
                );
            server.getCommitHistory.mockImplementation((_repo, done) =>
                done({ success: true, data: [] })
            );
            const replay = manager.triggerSync();
            await manager.saveDraft("p1", "newer blocks", "Newer save");
            await manager.triggerSync();
            expect(server.editProject).toHaveBeenCalledTimes(1);
            finishFirstUpload({ success: true, sha: "older" });
            await replay;

            expect(server.editProject.mock.calls.map(call => call[3])).toEqual([
                "Older save",
                "Newer save"
            ]);
        });

        test("does not refresh on failed sync unless some commits reached the server", async () => {
            const onSyncComplete = jest.fn();

            manager.destroy();
            manager = new OfflineCommitManager(storage, server, null, onSyncComplete);

            storage.data.Projects.p1.commitDrafts = [{ status: "pending" }];

            jest.spyOn(manager, "syncPending")
                .mockResolvedValueOnce({ success: false, synced: 0 })
                .mockResolvedValueOnce({ success: false, synced: 1 });

            await manager._onOnline();

            expect(onSyncComplete).not.toHaveBeenCalled();

            await manager._onOnline();

            expect(onSyncComplete).toHaveBeenCalledTimes(1);
        });

        test("notifies after an offline repo is published even with no drafts", async () => {
            const onSyncComplete = jest.fn();

            manager.destroy();
            manager = new OfflineCommitManager(storage, server, null, onSyncComplete);

            await manager.queueRepoCreation("p1", {
                projectName: "Offline song"
            });

            const repo = storage.data.Projects.p1.pendingRepoCreation.repoName;

            server.addProject.mockImplementation((payload, cb) =>
                cb({
                    success: true,
                    repository: repo,
                    key: "real-key"
                })
            );

            server.getCommitHistory.mockImplementation((name, cb) =>
                cb({ success: true, data: [] })
            );

            await manager._onOnline();

            expect(onSyncComplete).toHaveBeenCalledTimes(1);
        });

        test("creates pending repos first, updates GitRepoData, and syncs all drafts", async () => {
            storage.data.Projects.p_off = {
                ProjectName: "Offline Song",
                ProjectData: { melody: [1, 2, 3] },
                commitDrafts: [
                    {
                        id: "d_off_1",
                        message: "Recorded melody",
                        data: { melody: [1, 2, 3] },
                        timestamp: 100,
                        status: "pending"
                    },
                    {
                        id: "d_off_2",
                        message: "Added harmony",
                        data: { melody: [1, 2, 3], harmony: [4, 5, 6] },
                        timestamp: 200,
                        status: "pending"
                    }
                ],
                pendingRepoCreation: {
                    status: "pending",
                    projectName: "Offline Song",
                    repoName: "Offline-Song-abcdef12",
                    description: "Offline draft",
                    tags: ["folk"]
                },
                GitRepoData: {
                    repoName: "Offline-Song-abcdef12",
                    hashedKey: ""
                }
            };

            server.addProject.mockImplementation((payloadStr, cb) => {
                cb({
                    success: true,
                    repository: "Offline-Song-abcdef12",
                    key: "real-secret-key-123"
                });
            });

            server.editProject.mockImplementation((repo, key, data, msg, cb) => {
                cb({ success: true, sha: `sha-${msg}` });
            });

            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({
                    success: true,
                    data: [
                        { sha: "sha-Added harmony", message: "Added harmony" },
                        { sha: "sha-Recorded melody", message: "Recorded melody" }
                    ]
                });
            });

            await manager._onOnline();

            expect(server.addProject).toHaveBeenCalledTimes(1);
            expect(server.editProject).toHaveBeenCalledTimes(2);
            expect(storage.addGitRepoData).toHaveBeenCalledWith(
                "p_off",
                "Offline-Song-abcdef12",
                "Offline draft",
                ["folk"],
                "real-secret-key-123"
            );
            expect(storage.clearPendingRepoCreation).toHaveBeenCalledWith("p_off");

            // Check postMessage sent to parent window
            expect(window.parent.postMessage).toHaveBeenCalledWith(
                {
                    type: "MB_GIT_STATE",
                    repoName: "Offline-Song-abcdef12",
                    hashedKey: "real-secret-key-123"
                },
                window.location.origin
            );

            expect(window.parent.postMessage).toHaveBeenCalledWith(
                { type: "MB_SYNC_COMPLETE", synced: 2 },
                window.location.origin
            );
        });

        test("does not report sync complete when pending repo creation fails", async () => {
            storage.data.Projects.p_off = {
                ProjectName: "Offline Song",
                ProjectData: { melody: [1, 2, 3] },
                commitDrafts: [
                    {
                        id: "d_off_1",
                        message: "Recorded melody",
                        data: { melody: [1, 2, 3] },
                        timestamp: 100,
                        status: "pending"
                    }
                ],
                pendingRepoCreation: {
                    status: "pending",
                    projectName: "Offline Song",
                    repoName: "Offline-Song-abcdef12"
                },
                GitRepoData: {
                    repoName: "Offline-Song-abcdef12",
                    hashedKey: ""
                }
            };
            server.addProject.mockImplementation((payloadStr, cb) => {
                cb({ success: false, error: "CREATE_FAILED" });
            });

            await manager._onOnline();

            expect(storage.data.Projects.p_off.pendingRepoCreation.status).toBe("pending");
            expect(server.editProject).not.toHaveBeenCalled();
            expect(window.parent.postMessage).not.toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_SYNC_COMPLETE" }),
                window.location.origin
            );
        });
    });

    describe("Local History & Cached Commits", () => {
        test("getLocalHistory combines pending drafts and cached commits newest-first", () => {
            storage.data.Projects.p1.commitDrafts = [
                {
                    id: "draft-1",
                    message: "Draft 1",
                    data: {},
                    timestamp: new Date("2026-08-15T10:00:00.000Z").getTime(),
                    status: "pending"
                }
            ];
            storage.data.Projects.p1.cachedCommits = [
                {
                    sha: "sha-synced-1",
                    message: "Synced 1",
                    author: "Student",
                    date: "2026-08-10T10:00:00.000Z"
                }
            ];

            const history = manager.getLocalHistory("p1");

            expect(history.length).toBe(2);
            expect(history[0].message).toBe("Draft 1");
            expect(history[0].status).toBe("pending");
            expect(history[1].sha).toBe("sha-synced-1");
            expect(history[1].status).toBe("synced");
        });

        test("synced drafts don't show up twice next to the cached commits", async () => {
            storage.data.Projects.p1.commitDrafts = [
                {
                    id: "d1",
                    message: "Added chords",
                    data: { step: 1 },
                    timestamp: new Date("2026-08-18T10:00:00.000Z").getTime(),
                    status: "pending",
                    sha: null
                }
            ];

            // PUT /edit answers { message } with no sha, so editProject calls back
            // with { success: true } only
            server.editProject.mockImplementation((repo, key, data, msg, cb) => {
                cb({ success: true });
            });
            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({
                    success: true,
                    data: [
                        {
                            sha: "sha-chords-1",
                            message: "Added chords",
                            date: "2026-08-18T10:00:05.000Z"
                        }
                    ]
                });
            });

            await manager.syncPending("p1", "my-jazz-project-12345678", "hashed-key-p1");

            const history = manager.getLocalHistory("p1");
            expect(history.map(c => c.message)).toEqual(["Added chords"]);
            expect(history[0].sha).toBe("sha-chords-1");
            expect(storage.data.Projects.p1.commitDrafts).toEqual([]);
        });

        test("refreshCache keeps synced drafts when the history fetch fails", async () => {
            storage.data.Projects.p1.commitDrafts = [
                { id: "d1", message: "Added chords", timestamp: 1000, status: "synced", sha: null }
            ];
            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({ success: false });
            });

            await manager.refreshCache("p1", "my-jazz-project-12345678");

            expect(storage.data.Projects.p1.commitDrafts.length).toBe(1);
        });

        test("refreshCache leaves pending drafts alone", async () => {
            storage.data.Projects.p1.commitDrafts = [
                { id: "d1", message: "Synced", timestamp: 1000, status: "synced", sha: null },
                { id: "d2", message: "Not yet", timestamp: 2000, status: "pending", sha: null }
            ];
            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({ success: true, data: [{ sha: "s1", message: "Synced", date: "2026-08-01" }] });
            });

            await manager.refreshCache("p1", "my-jazz-project-12345678");

            expect(storage.data.Projects.p1.commitDrafts.map(d => d.id)).toEqual(["d2"]);
        });

        test("refreshCache keeps synced drafts the cached history doesn't cover", async () => {
            storage.data.Projects.p1.commitDrafts = [1, 2, 3, 4, 5].map(i => ({
                id: `d${i}`,
                message: `Save ${i}`,
                timestamp: i * 1000,
                status: "synced",
                sha: null
            }));
            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({
                    success: true,
                    data: [5, 4, 3].map(i => ({
                        sha: `s${i}`,
                        message: `Save ${i}`,
                        date: "2026-08-01"
                    }))
                });
            });

            await manager.refreshCache("p1", "my-jazz-project-12345678");

            expect(storage.data.Projects.p1.commitDrafts.map(d => d.id)).toEqual(["d1", "d2"]);
            expect(
                manager
                    .getLocalHistory("p1")
                    .map(c => c.message)
                    .sort()
            ).toEqual(["Save 1", "Save 2", "Save 3", "Save 4", "Save 5"]);
        });

        test("refreshCache keeps synced drafts when the history is empty", async () => {
            storage.data.Projects.p1.commitDrafts = [
                { id: "d1", message: "Added chords", timestamp: 1000, status: "synced", sha: null }
            ];
            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({ success: true, data: [] });
            });

            await manager.refreshCache("p1", "my-jazz-project-12345678");

            expect(storage.data.Projects.p1.commitDrafts.length).toBe(1);
        });

        test("refreshCache caps commit cache to 3 entries", async () => {
            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({
                    success: true,
                    data: [
                        { sha: "s5", message: "Five", date: "2026-08-05" },
                        { sha: "s4", message: "Four", date: "2026-08-04" },
                        { sha: "s3", message: "Three", date: "2026-08-03" },
                        { sha: "s2", message: "Two", date: "2026-08-02" },
                        { sha: "s1", message: "One", date: "2026-08-01" }
                    ]
                });
            });

            await manager.refreshCache("p1", "my-jazz-project-12345678");

            expect(storage.setCachedCommits).toHaveBeenCalledWith("p1", [
                expect.objectContaining({ sha: "s5" }),
                expect.objectContaining({ sha: "s4" }),
                expect.objectContaining({ sha: "s3" })
            ]);
        });
    });
});
