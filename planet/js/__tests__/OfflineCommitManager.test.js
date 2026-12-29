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
        Object.defineProperty(navigator, "locks", {
            configurable: true,
            value: { request: (name, run) => run() }
        });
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
            get: jest.fn(async () => null),
            set: jest.fn(async () => {}),
            _enqueueWrite: async apply => apply(await storage.get()),
            _mergeCommitDrafts: jest.fn(),
            _commitToStorage: jest.fn(async () => {}),
            preparePendingRepoCreation: ProjectStorage.prototype.preparePendingRepoCreation,
            _saveRepoConfirmation: ProjectStorage.prototype._saveRepoConfirmation,
            savePendingRepoBinding: ProjectStorage.prototype.savePendingRepoBinding,
            reserveDraftReplay: jest.fn((...args) => {
                const reserveStorage = {
                    ...storage,
                    _persistOpenRecoveryCopy: jest.fn(),
                    _enqueueWrite: async apply => apply((await storage.get()) ?? storage.data)
                };
                return ProjectStorage.prototype.reserveDraftReplay.apply(reserveStorage, args);
            }),
            settleDraftReplay: (...args) => {
                const settleStorage = {
                    ...storage,
                    _enqueueWrite: async apply => apply((await storage.get()) ?? storage.data)
                };
                return ProjectStorage.prototype.settleDraftReplay.apply(settleStorage, args);
            },
            releasePendingRepoCreation: jest.fn(
                ProjectStorage.prototype.releasePendingRepoCreation
            ),
            confirmPendingRepoCreation: jest.fn(
                ProjectStorage.prototype.confirmPendingRepoCreation
            ),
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
                    if (status === "synced") delete draft.replayAttempt;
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
            getKey: jest.fn(),
            editProject: jest.fn(),
            getCommitHistory: jest.fn()
        };

        manager = new OfflineCommitManager(storage, server);
    });

    afterEach(() => {
        manager.destroy();
        delete navigator.locks;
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

        test("continues reconnect handling when the reconnect callback throws", async () => {
            const error = new Error("reconnect failed");
            const onReconnect = jest.fn(() => {
                throw error;
            });

            const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

            manager.destroy();
            manager = new OfflineCommitManager(storage, server, onReconnect);

            await new Promise(resolve => setTimeout(resolve, 0));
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

        test("skips a draft another tab already synced", async () => {
            const project = storage.data.Projects.p1;
            const draft = { id: "already-saved", status: "pending", timestamp: 1 };
            project.commitDrafts = [draft];
            storage.get.mockResolvedValue({
                Projects: {
                    p1: {
                        ...project,
                        commitDrafts: [{ ...draft, status: "synced", sha: "remote" }]
                    }
                }
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            const { repoName, hashedKey } = project.GitRepoData;
            await expect(manager.syncPending("p1", repoName, hashedKey)).resolves.toMatchObject({
                synced: 0
            });
            expect(server.editProject).not.toHaveBeenCalled();
            expect(draft).toMatchObject({ status: "synced", sha: "remote" });
            expect(window.parent.postMessage).toHaveBeenCalledWith(
                { type: "MB_SYNC_COMPLETE", synced: 0 },
                window.location.origin
            );
        });

        test("removes an acknowledged and pruned draft even when history is unavailable", async () => {
            const project = storage.data.Projects.p1;
            const draft = { id: "pruned", status: "pending" };
            project.commitDrafts = [draft];
            storage.baseData = { Projects: { p1: { commitDrafts: [draft] } } };
            storage.get.mockResolvedValue({ Projects: { p1: { ...project, commitDrafts: [] } } });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await manager.syncPending("p1");
            expect(project.commitDrafts).toEqual([]);
            expect(server.editProject).not.toHaveBeenCalled();
            expect(window.parent.postMessage).toHaveBeenCalledWith(
                { type: "MB_SYNC_COMPLETE", synced: 0 },
                window.location.origin
            );
        });

        test("releases the unsent attempt if Publisher replaces the binding during reservation", async () => {
            const project = storage.data.Projects.p1;
            const draft = { id: "draft", status: "pending" };
            project.commitDrafts = [draft];
            storage.set.mockImplementationOnce(async () => {
                project.GitRepoData = { repoName: "replacement", hashedKey: "new-key" };
            });
            await expect(manager.syncPending("p1")).resolves.toMatchObject({ success: false });
            expect(server.editProject).not.toHaveBeenCalled();
            expect(draft).toEqual({ id: "draft", status: "pending" });
        });

        test("reports unavailable sync without uploading or dropping a draft", async () => {
            delete navigator.locks;
            const draft = { id: "draft", status: "pending" };
            storage.data.Projects.p1.commitDrafts = [draft];
            await expect(manager.syncPending("p1")).resolves.toEqual({
                success: false,
                synced: 0,
                error: "SYNC_UNAVAILABLE"
            });
            expect(server.editProject).not.toHaveBeenCalled();
            expect(storage.data.Projects.p1.commitDrafts).toEqual([draft]);
            expect(window.parent.postMessage).toHaveBeenCalledWith(
                { type: "MB_SYNC_UNAVAILABLE", projectId: "p1" },
                window.location.origin
            );
        });

        test.each([false, true])(
            "starts the replay deadline after the queue wait, storage write expires: %s",
            async expires => {
                jest.useFakeTimers();
                try {
                    server.RequestTimeout = 100;
                    const project = storage.data.Projects.p1;
                    const draft = { id: "draft", status: "pending" };
                    project.commitDrafts = [draft];
                    storage.get.mockResolvedValueOnce(null).mockImplementationOnce(async () => {
                        jest.setSystemTime(Date.now() + 2 * server.RequestTimeout);
                        return null;
                    });
                    const start = Date.now();
                    storage.set.mockImplementationOnce(async () => {
                        expect(draft.replayAttempt.until).toBe(start + 3 * server.RequestTimeout);
                        if (expires) jest.setSystemTime(draft.replayAttempt.until);
                    });
                    server.editProject.mockImplementation(
                        (repo, key, data, message, done, deadline) => {
                            expect(deadline).toBe(Date.now() + server.RequestTimeout);
                            done({ success: true });
                        }
                    );
                    jest.spyOn(manager, "refreshCache").mockResolvedValue();
                    await expect(manager.syncPending("p1")).resolves.toMatchObject({
                        success: !expires,
                        synced: expires ? 0 : 1
                    });
                    expect(server.editProject).toHaveBeenCalledTimes(expires ? 0 : 1);
                    expect(draft.replayAttempt).toBeUndefined();
                } finally {
                    jest.useRealTimers();
                }
            }
        );

        test("records replay in project storage even when Web Storage has no space", async () => {
            const project = storage.data.Projects.p1;
            const draft = { id: "draft-quota", status: "pending" };
            project.commitDrafts = [draft];
            const webStorage = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("quota");
            });
            try {
                server.editProject.mockImplementation((repo, key, data, message, done) => {
                    expect(draft.replayAttempt.until).toBeGreaterThan(Date.now());
                    expect(storage.set).toHaveBeenCalled();
                    done({ success: true });
                });
                jest.spyOn(manager, "refreshCache").mockResolvedValue();
                await expect(manager.syncPending("p1")).resolves.toMatchObject({ synced: 1 });
                expect(server.editProject).toHaveBeenCalledTimes(1);
            } finally {
                webStorage.mockRestore();
            }
        });

        test("retries a failed release before resending a definitively rejected draft", async () => {
            const draft = { id: "retry", status: "pending" };
            storage.data.Projects.p1.commitDrafts = [draft];
            storage.settleDraftReplay = jest.fn(storage.settleDraftReplay);
            server.editProject
                .mockImplementationOnce((repo, key, data, message, done) => {
                    storage.set.mockRejectedValueOnce(new Error("Storage write failed"));
                    done({ success: false, error: "Request rejected" });
                })
                .mockImplementationOnce((repo, key, data, message, done) =>
                    done({ success: true })
                );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();

            await expect(manager.syncPending("p1")).rejects.toThrow("Storage write failed");
            expect(draft.replayAttempt).toBeDefined();
            await expect(manager.syncPending("p1")).resolves.toMatchObject({
                success: true,
                synced: 1
            });
            expect(server.editProject).toHaveBeenCalledTimes(2);
            expect(storage.settleDraftReplay).toHaveBeenCalledTimes(2);
        });

        test("releases replay after an uncertain edit and waits for an acknowledgment", async () => {
            const project = storage.data.Projects.p1;
            const draft = { id: "uncertain-edit", status: "pending", timestamp: 1 };
            project.commitDrafts = [draft];
            server.editProject.mockImplementation((repo, key, data, message, done) =>
                done({ success: false, uncertain: true })
            );
            await manager.triggerSync();
            expect(manager._replays.has("p1")).toBe(false);
            await manager.triggerSync();
            expect(server.editProject).toHaveBeenCalledTimes(1);
            storage.get.mockResolvedValue({
                Projects: { p1: { ...project, commitDrafts: [{ ...draft, status: "synced" }] } }
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await manager.triggerSync();
            expect(draft.status).toBe("synced");
            expect(server.editProject).toHaveBeenCalledTimes(1);
        });

        test("keeps the request queued if confirming it fails to save", async () => {
            const pending = { status: "pending", repoName: "queued" };
            const placeholder = { repoName: "queued" };
            const project = { pendingRepoCreation: pending, GitRepoData: placeholder };
            storage.data.Projects.p1 = project;
            storage._commitToStorage.mockRejectedValueOnce(new Error("Disk full"));
            const binding = { repoName: "queued", hashedKey: "confirmed" };

            await expect(
                storage.confirmPendingRepoCreation("p1", pending, binding)
            ).rejects.toThrow("Disk full");
            expect(project.pendingRepoCreation).toBe(pending);
            expect(project.GitRepoData).toBe(placeholder);
            await expect(storage.confirmPendingRepoCreation("p1", pending, binding)).resolves.toBe(
                true
            );
        });

        test("does not replace a binding published while offline creation was in flight", async () => {
            const pending = { status: "pending", repoName: "old-repo" };
            storage.data.Projects.p1 = { pendingRepoCreation: pending, ProjectData: "song" };
            const newer = { repoName: "new-repo", hashedKey: "new-key" };
            server.addProject.mockImplementation((payload, done) => {
                storage.get.mockResolvedValue({
                    Projects: { p1: { pendingRepoCreation: null, GitRepoData: newer } }
                });
                done({ success: true, repository: "old-repo", key: "old-key" });
            });
            await manager.triggerSync();
            expect(server.addProject).toHaveBeenCalledTimes(1);
            expect(storage._commitToStorage).toHaveBeenCalledTimes(1);
            expect(server.editProject).not.toHaveBeenCalled();
        });

        test("an acknowledgment cannot restore a project deleted in another tab", async () => {
            const persisted = new Map();
            const realStorage = new ProjectStorage({});
            realStorage.LocalStorage = {
                getItem: async key => persisted.get(key) ?? null,
                setItem: async (key, value) => persisted.set(key, value)
            };
            const project = storage.data.Projects.p1;
            project.commitDrafts = ["first", "second"].map((id, timestamp) => ({
                id,
                timestamp,
                status: "pending"
            }));
            await realStorage.set(realStorage.LocalStorageKey, storage.data);
            await realStorage.restore();
            manager.storage = realStorage;
            const { repoName, hashedKey } = project.GitRepoData;
            server.editProject.mockImplementation(async (repo, key, data, msg, done) => {
                await realStorage.set(realStorage.LocalStorageKey, { Projects: {} });
                done({ success: true });
            });
            await manager.syncPending("p1", repoName, hashedKey);
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect((await realStorage.get(realStorage.LocalStorageKey)).Projects).toEqual({});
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
        test("drops a requested second pass when destroyed during sync", async () => {
            storage.data.Projects.p1.commitDrafts = [{ id: "one", status: "pending" }];
            let finish;
            const sync = jest.spyOn(manager, "syncPending").mockImplementation(
                () =>
                    new Promise(resolve => {
                        finish = resolve;
                    })
            );
            const first = manager._onOnline();
            await manager.triggerSync();
            manager.destroy();
            finish({ success: true, synced: 0 });
            await first;
            expect(sync).toHaveBeenCalledTimes(1);
        });

        test("syncs tracked projects while repository creation is pending", async () => {
            let finishCreate;
            const create = jest.spyOn(manager, "_createPendingRepo").mockImplementation(
                () =>
                    new Promise(resolve => {
                        finishCreate = resolve;
                    })
            );
            storage.data.Projects.p2 = {
                pendingRepoCreation: { status: "pending", repoName: "new" }
            };
            const tracked = storage.data.Projects.p1;
            tracked.commitDrafts = [{ id: "one", status: "pending" }];
            const sync = jest
                .spyOn(manager, "syncPending")
                .mockResolvedValue({ success: true, synced: 0 });

            const first = manager.triggerSync();
            await Promise.resolve();
            await Promise.resolve();
            expect(sync).toHaveBeenCalledTimes(1);

            await manager.triggerSync();
            expect(create).toHaveBeenCalledTimes(1);
            expect(sync).toHaveBeenCalledTimes(2);

            storage.data.Projects.p2 = {
                pendingRepoCreation: null,
                GitRepoData: { repoName: "new", hashedKey: "key" },
                commitDrafts: [{ id: "queued", status: "pending" }]
            };
            finishCreate({ success: false, synced: 0 });
            await first;
            expect(sync).toHaveBeenCalledWith("p2", "new", "key");
        });

        test("retries when connectivity recovers during an unfinished pass", async () => {
            storage.data.Projects.p1.commitDrafts = [{ id: "one", status: "pending" }];
            let finish;
            const sync = jest
                .spyOn(manager, "syncPending")
                .mockImplementationOnce(
                    () =>
                        new Promise(resolve => {
                            finish = resolve;
                        })
                )
                .mockResolvedValue({ success: true, synced: 0 });
            const first = manager._onOnline();
            manager._monitor.isOnline = false;
            manager._monitor.isOnline = true;
            await manager._onOnline();
            finish({ success: false, synced: 0 });
            await first;
            expect(sync).toHaveBeenCalledTimes(2);
        });

        test("stops scheduling drafts after the backend goes offline", async () => {
            storage.data.Projects.p1.commitDrafts = [
                { id: "one", status: "pending", timestamp: 1 },
                { id: "two", status: "pending", timestamp: 2 }
            ];
            server.editProject.mockImplementation((_repo, _key, _data, _message, done) => {
                manager._monitor.isOnline = false;
                done({ success: true });
            });
            await manager._onOnline();
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(storage.data.Projects.p1.commitDrafts[1].status).toBe("pending");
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

        test("does not create a repository for a project deleted in another tab", async () => {
            storage.data.Projects.p1.pendingRepoCreation = {
                repoName: "queued",
                status: "pending"
            };
            storage.get.mockResolvedValue({ Projects: {} });
            await manager.triggerSync();
            expect(server.addProject).not.toHaveBeenCalled();
        });

        test("keeps Publisher's binding and drains drafts past the obsolete request", async () => {
            const project = storage.data.Projects.p1;
            const binding = { repoName: "published-repo", hashedKey: "published-key" };
            project.pendingRepoCreation = { repoName: "queued", status: "pending" };
            project.GitRepoData = { repoName: "queued" };
            project.commitDrafts = [{ id: "one", data: "song", status: "pending" }];
            storage.get.mockResolvedValue({
                Projects: { p1: { ...project, GitRepoData: binding } }
            });
            server.editProject.mockImplementation((repo, key, data, msg, done) =>
                done({ success: true })
            );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await manager.triggerSync();
            expect(project.pendingRepoCreation).toBeNull();
            expect(project.GitRepoData).toBe(binding);
            expect(server.addProject).not.toHaveBeenCalled();
            expect(server.editProject).toHaveBeenCalledWith(
                "published-repo",
                "published-key",
                "song",
                undefined,
                expect.any(Function),
                expect.any(Number)
            );
        });

        test("retries a failed release before attempting a known-unsent creation", async () => {
            const project = storage.data.Projects.p1;
            project.pendingRepoCreation = { repoName: "queued", status: "pending" };
            project.GitRepoData = { repoName: "queued" };
            storage.releasePendingRepoCreation.mockRejectedValueOnce(new Error("quota"));
            server.addProject.mockImplementationOnce((payload, done) =>
                done({ success: false, notSent: true })
            );
            server.addProject.mockImplementationOnce((payload, done) =>
                done({ success: true, repository: "queued", key: "key" })
            );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await manager.triggerSync();
            expect(project.pendingRepoCreation.attempted).toBe(true);
            await manager.triggerSync();
            expect(storage.releasePendingRepoCreation).toHaveBeenCalledTimes(2);
            expect(server.addProject).toHaveBeenCalledTimes(2);
            expect(project.pendingRepoCreation).toBeNull();
        });

        test("releases an unconfirmed create and does not POST again while awaiting a key", async () => {
            const project = storage.data.Projects.p1;
            project.pendingRepoCreation = { repoName: "queued", status: "pending" };
            project.GitRepoData = { repoName: "queued" };
            server.addProject.mockImplementation((payload, done) => done({ success: false }));
            const first = manager.triggerSync();
            await first;
            expect(manager._replays.has("p1")).toBe(false);
            expect(project.pendingRepoCreation.attempted).toBe(true);
            await manager.triggerSync();
            expect(server.addProject).toHaveBeenCalledTimes(1);
            server.getKey.mockReturnValue("confirmed");
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await manager.triggerSync();
            expect(server.addProject).toHaveBeenCalledTimes(1);
            expect(project.pendingRepoCreation).toBeNull();
            expect(project.GitRepoData).toMatchObject({
                repoName: "queued",
                hashedKey: "confirmed"
            });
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
            expect(storage.data.Projects.p_off.GitRepoData).toEqual({
                repoName: "Offline-Song-abcdef12",
                description: "Offline draft",
                tags: ["folk"],
                hashedKey: "real-secret-key-123"
            });
            expect(storage.data.Projects.p_off.pendingRepoCreation).toBeNull();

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
