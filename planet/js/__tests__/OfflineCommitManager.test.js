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
const ServerInterface = require("../ServerInterface");

describe("OfflineCommitManager", () => {
    let storage;
    let server;
    let manager;
    let postedMessages;

    beforeEach(() => {
        localStorage.clear();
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
            removeSyncedDrafts: jest.fn(async (id, commits, repo) =>
                ProjectStorage.prototype.removeSyncedDrafts.call(storage, id, commits, repo)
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

    test("reserves save orders using valid drafts when other project entries are malformed", () => {
        const timestamp = Date.now() + 1000;
        Object.assign(storage.data.Projects, {
            invalid: null,
            primitive: "invalid",
            array: [],
            invalidDrafts: { commitDrafts: { timestamp } },
            valid: { commitDrafts: [null, { timestamp }] }
        });

        expect(manager.reserveSave()).toBe(timestamp + 1);
        expect(manager.reserveSave()).toBe(timestamp + 2);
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

    test("a rejected online edit leaves one durable snapshot and blocks replay after reload", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const api = Object.create(ServerInterface.prototype);
        api.offlineManager = manager;
        storage.data.Projects.p1.GitRepoData.repoName = "repo";
        let persisted, release, entered;
        const gate = new Promise(resolve => {
            release = resolve;
        });
        const started = new Promise(resolve => {
            entered = resolve;
        });
        storage.save.mockImplementation(async () => {
            entered();
            await gate;
            persisted = JSON.parse(JSON.stringify(storage.data));
        });
        api.editProject = jest.fn().mockRejectedValue(new Error("lost acknowledgement"));
        const callback = jest.fn();
        const saving = api.commitProject("p1", "repo", "key", "A", "first", callback);
        await started;
        expect(api.editProject).not.toHaveBeenCalled();
        release();
        await saving;
        expect(persisted.Projects.p1.commitDrafts).toMatchObject([
            { data: "A", status: "pending", reconcileBeforeRetry: true }
        ]);
        expect(callback).toHaveBeenCalledWith({ success: true, offline: true, uncertain: true });
        expect(api.editProject).toHaveBeenCalledTimes(1);
        expect(storage.data.Projects.p1.commitDrafts).toHaveLength(1);
        const reloaded = new OfflineCommitManager({ ...storage, data: persisted }, api);
        try {
            const next = jest.fn();
            await expect(reloaded.commitAfterPending("p1", "repo", "key", next)).rejects.toThrow(
                "EDIT_RESULT_UNCERTAIN"
            );
            expect(next).not.toHaveBeenCalled();
            expect(api.editProject).toHaveBeenCalledTimes(1);
        } finally {
            reloaded.destroy();
        }
    });

    test.each(["offline", "aborted"])(
        "a %s save skipped before dispatch stays retryable",
        async state => {
            await new Promise(resolve => setTimeout(resolve, 0));
            manager._monitor.isOnline = state !== "offline";
            const send = jest.fn().mockResolvedValue({ skipped: true });
            await expect(manager.dispatchOnline("p1", "A", "first", 1, send)).resolves.toEqual({
                success: true,
                offline: true
            });
            expect(send).toHaveBeenCalledTimes(state === "offline" ? 0 : 1);
            expect(storage.data.Projects.p1.commitDrafts[0].reconcileBeforeRetry).toBeUndefined();
            manager._monitor.isOnline = true;
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            if (state === "offline") await manager._onOnline();
            else await new Promise(resolve => setTimeout(resolve, 0));
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("synced");
        }
    );

    test.each(["foreground", "replay"])(
        "checks earlier holds merged while saving a %s intent",
        async mode => {
            const project = storage.data.Projects.p1;
            project.GitRepoData.repoName = "repo";
            const earlier = {
                id: "a",
                attemptId: "held",
                timestamp: 1,
                repoName: "repo",
                status: "pending",
                reconcileBeforeRetry: true
            };
            storage.save.mockImplementationOnce(async () => {
                project.commitDrafts.unshift(earlier);
            });
            const send = jest.fn().mockResolvedValue({ success: true });
            if (mode === "foreground") {
                await expect(
                    manager.dispatchOnline("p1", "B", "second", 2, send, "repo")
                ).resolves.toEqual({ success: true, offline: true });
            } else {
                // Two tabs can assign the same millisecond to different saves.
                project.commitDrafts.push({ id: "b", data: "B", timestamp: 1, status: "pending" });
                await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
                    success: false,
                    error: "EARLIER_SAVE_PENDING"
                });
            }
            expect(send).not.toHaveBeenCalled();
            expect(server.editProject).not.toHaveBeenCalled();
            expect(project.commitDrafts[0].reconcileBeforeRetry).toBe(true);
            expect(project.commitDrafts[1].reconcileBeforeRetry).toBeUndefined();
            expect(project.commitDrafts[1].data).toBe("B");
        }
    );

    test("does not dispatch or create a held intent if the receipt cannot be reserved", async () => {
        const send = jest.fn();
        jest.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
            throw new Error("quota");
        });
        await expect(manager.dispatchOnline("p1", "A", "first", 1, send)).rejects.toThrow("quota");
        expect(send).not.toHaveBeenCalled();
        expect(storage.data.Projects.p1.commitDrafts).toEqual([]);
        expect(storage.save).not.toHaveBeenCalled();
    });

    test("orders a new save after drafts merged into the same projects object", () => {
        const timestamp = manager.reserveSave() + 1000;
        storage.data.Projects.p1.commitDrafts.push({ timestamp });
        expect(manager.reserveSave()).toBe(timestamp + 1);
    });

    test("orders a newer imported draft after this tab's older draft", async () => {
        const old = { id: "old", timestamp: 1, status: "pending", data: "old" };
        const newer = { id: "new", timestamp: 2, status: "pending", data: "new" };
        manager._draftOrders.set(old.id, 1);
        storage.data.Projects.p1.commitDrafts = [newer, old];
        server.editProject.mockImplementation((_repo, _key, _data, _message, done) =>
            done({ success: true })
        );
        jest.spyOn(manager, "refreshCache").mockResolvedValue();
        await manager.syncPending("p1", "repo", "key");
        expect(server.editProject.mock.calls.map(call => call[2])).toEqual(["old", "new"]);
    });

    test.each(["remove", "retry"])(
        "reserves the %s receipt before the last available storage is consumed",
        async outcome => {
            const write = Storage.prototype.setItem;
            let persisted;
            const send = jest.fn(async () => {
                persisted = JSON.parse(JSON.stringify(storage.data));
                jest.spyOn(Storage.prototype, "setItem").mockImplementation(function (key, value) {
                    if (value.length > (this.getItem(key)?.length || 0)) throw new Error("quota");
                    write.call(this, key, value);
                });
                storage.save.mockRejectedValueOnce(new Error("full"));
                return outcome === "remove" ? { success: true } : { skipped: true };
            });
            try {
                await manager.dispatchOnline("p1", "A", "first", 1, send);
                const held = persisted.Projects.p1.commitDrafts[0];
                const key = manager._receiptKey("p1", held);
                expect(JSON.parse(localStorage.getItem(key)).outcome).toBe(outcome);
                storage.data = persisted;
                const restored = new OfflineCommitManager(storage, server);
                try {
                    await restored._flushSaveStatus("p1");
                    expect(localStorage.getItem(key)).toBeNull();
                    const drafts = storage.data.Projects.p1.commitDrafts;
                    expect(drafts).toHaveLength(outcome === "retry" ? 1 : 0);
                    expect(drafts[0]?.reconcileBeforeRetry).toBeUndefined();
                } finally {
                    restored.destroy();
                }
            } finally {
                jest.restoreAllMocks();
            }
        }
    );

    test("a failed cleanup after acknowledgement retries storage before another PUT", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        storage.save.mockResolvedValueOnce().mockRejectedValueOnce(new Error("quota"));
        const send = jest.fn().mockResolvedValue({ success: true });
        await expect(manager.dispatchOnline("p1", "A", "first", 1, send)).resolves.toEqual({
            success: true
        });
        expect(storage.data.Projects.p1.commitDrafts).toHaveLength(0);
        const next = jest.fn();
        storage.save.mockRejectedValueOnce(new Error("quota"));
        await expect(manager.commitAfterPending("p1", "repo", "key", next)).rejects.toThrow(
            "quota"
        );
        expect(next).not.toHaveBeenCalled();
        await manager.commitAfterPending("p1", "repo", "key", next);
        expect(next).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledTimes(1);
    });

    test.each([true, false])(
        "removing an intent changes history without reporting a sync: %s",
        async success => {
            await manager.dispatchOnline("p1", "A", "first", 1, async () => ({ success }));
            expect(storage.data.Projects.p1.commitDrafts).toHaveLength(0);
            expect(postedMessages.some(message => message.type === "MB_SYNC_COMPLETE")).toBe(false);
        }
    );

    test("retains receipts independently and refreshes history when synced attempts are recovered", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const drafts = ["a", "b"].map((id, index) => ({
            id,
            attemptId: "attempt-" + index,
            status: "pending",
            reconcileBeforeRetry: true
        }));
        storage.data.Projects.p1.commitDrafts = drafts;
        storage.updateDraftStatus.mockRejectedValue(new Error("disk"));
        for (const draft of drafts) {
            await expect(manager._persistOutcome("p1", draft, "synced")).rejects.toThrow("disk");
        }
        const receiptKeys = Object.keys(localStorage).filter(key =>
            key.startsWith("mbGitFinishedIntent:p1:")
        );
        expect(receiptKeys).toHaveLength(2);
        manager._pendingStatusWrites.clear();
        storage.data.Projects.p1.commitDrafts = [drafts[0]];
        await manager._flushSaveStatus("p1");
        expect(drafts[0].status).toBe("synced");
        expect(localStorage.getItem(manager._receiptKey("p1", drafts[1]))).not.toBeNull();
        storage.data.Projects.p1.commitDrafts = [drafts[1]];
        await manager._flushSaveStatus("p1");
        expect(drafts.map(draft => draft.status)).toEqual(["synced", "synced"]);
        expect(receiptKeys.every(key => localStorage.getItem(key) === null)).toBe(true);
        expect(
            postedMessages.filter(message => message.type === "MB_HISTORY_CHANGED")
        ).toHaveLength(2);
        expect(postedMessages.some(message => message.type === "MB_SYNC_COMPLETE")).toBe(false);
    });

    test("applies a later synced receipt after an older retry even in reverse key order", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const draft = {
            id: "a",
            status: "pending",
            attemptId: "first",
            reconcileBeforeRetry: true
        };
        storage.data.Projects.p1.commitDrafts = [draft];
        const synced = { id: "a", attemptId: "second", outcome: "synced", sha: "saved-sha" };
        const retry = { id: "a", attemptId: "first", outcome: "retry" };
        localStorage.setItem(manager._receiptKey("p1", synced), JSON.stringify(synced));
        localStorage.setItem(manager._receiptKey("p1", retry), JSON.stringify(retry));
        localStorage.setItem(manager._replayKey("p1", draft), synced.attemptId);

        await manager._flushSaveStatus("p1");

        expect(draft).toMatchObject({ status: "synced", sha: "saved-sha" });
        expect(localStorage.getItem(manager._receiptKey("p1", synced))).toBeNull();
        expect(localStorage.getItem(manager._receiptKey("p1", retry))).toBeNull();
    });

    test("acknowledges a confirmed upload while the outcome write is still pending", async () => {
        let finishWrite;
        storage.save.mockResolvedValueOnce().mockImplementationOnce(
            () =>
                new Promise(resolve => {
                    finishWrite = resolve;
                })
        );
        await expect(
            manager.dispatchOnline("p1", "song", "save", 1, async () => ({ success: true }))
        ).resolves.toEqual({ success: true });
        const receipt = manager._pendingStatusWrites.get("p1");
        const key = manager._receiptKey("p1", receipt);
        expect(localStorage.getItem(key)).not.toBeNull();
        finishWrite();
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        expect(localStorage.getItem(key)).toBeNull();
    });

    test("applies a saved receipt to a restored backup only when its replay marker matches", async () => {
        const draft = { id: "restored", status: "pending", data: "A" };
        storage.data.Projects.p1.commitDrafts = [draft];
        const receipt = { ...draft, attemptId: "saved-attempt", outcome: "synced", sha: "sha-A" };
        localStorage.setItem(manager._replayKey("p1", draft), "different-attempt");
        localStorage.setItem(manager._receiptKey("p1", receipt), JSON.stringify(receipt));
        await manager._flushSaveStatus("p1");
        expect(draft.status).toBe("pending");
        localStorage.setItem(manager._replayKey("p1", draft), "saved-attempt");
        await manager._flushSaveStatus("p1");
        expect(draft.status).toBe("synced");
        expect(draft.sha).toBe("sha-A");
        expect(server.editProject).not.toHaveBeenCalled();
    });

    test.each(["receipt", "reconciliation"])(
        "a second restore cannot replay a draft confirmed by %s",
        async confirmation => {
            const store = new ProjectStorage({});
            const records = new Map();
            store.LocalStorage = {
                getItem: async key => records.get(key) ?? null,
                setItem: async (key, value) => records.set(key, value)
            };
            const draft = { id: "a", status: "pending", data: "A" };
            const receipt = {
                id: "a",
                attemptId: "attempt-a",
                outcome: "synced",
                sha: "sha-a",
                repoName: "repo"
            };
            const marker = manager._replayKey("p1", draft);
            const key = manager._receiptKey("p1", receipt);
            localStorage.setItem(marker, receipt.attemptId);
            if (confirmation === "receipt") localStorage.setItem(key, JSON.stringify(receipt));
            else {
                server.reconcileEditProject = jest.fn((repo, data, cb) =>
                    cb({ success: true, sha: receipt.sha })
                );
                jest.spyOn(manager, "refreshCache").mockResolvedValue();
            }
            await store.set(store.BackupStorageKey, {
                Projects: { p1: { commitDrafts: [draft] } }
            });
            manager.storage = store;
            await store.restore();
            await manager.syncPending("p1", "repo", "key");
            expect(localStorage.getItem(marker)).toBeNull();
            expect(localStorage.getItem(key)).toBeNull();

            records.delete(store.LocalStorageKey);
            await store.restore();
            expect(store.data.Projects.p1.commitDrafts).toEqual([
                { ...draft, status: "synced", sha: "sha-a", repoName: "repo" }
            ]);
            await manager.syncPending("p1", "repo", "key");
            expect(server.editProject).not.toHaveBeenCalled();
        }
    );

    test("removes an unsent intent after its primary write succeeds but verification fails", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const store = new ProjectStorage({});
        const records = new Map();
        let failReadback = false;
        store.LocalStorage = {
            getItem: async key => {
                if (key === store.LocalStorageKey && failReadback) {
                    failReadback = false;
                    throw new Error("verification failed");
                }
                return records.get(key) ?? null;
            },
            setItem: async (key, value) => {
                records.set(key, value);
                if (
                    key === store.LocalStorageKey &&
                    JSON.parse(value).Projects.p1.commitDrafts.some(
                        draft => draft.reconcileBeforeRetry
                    )
                )
                    failReadback = true;
            }
        };
        store.data = {
            Projects: {
                p1: { GitRepoData: { repoName: "repo", hashedKey: "key" }, commitDrafts: [] }
            }
        };
        await store.save();
        manager.storage = store;
        const send = jest.fn();

        await expect(manager.dispatchOnline("p1", "A", "save", 1, send)).rejects.toMatchObject({
            beforeDispatch: true,
            message: "verification failed"
        });

        expect(send).not.toHaveBeenCalled();
        expect(store.data.Projects.p1.commitDrafts).toEqual([]);
        for (const key of [store.LocalStorageKey, store.BackupStorageKey]) {
            expect((await store.get(key)).Projects.p1.commitDrafts).toEqual([]);
        }
        expect(manager._pendingStatusWrites.size).toBe(0);
    });

    test.each([null, "synced"])(
        "refreshes history when a draft is removed or synced: %s",
        async status => {
            const draft = {
                id: "draft",
                status: "pending",
                reconcileBeforeRetry: true,
                timestamp: 1
            };
            storage.data.Projects.p1.commitDrafts = [draft];
            storage.refreshDraftAttempt = jest.fn(async () => {
                const refreshed = status ? { ...draft, status } : undefined;
                storage.data.Projects.p1.commitDrafts = refreshed ? [refreshed] : [];
                return refreshed;
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await expect(manager.syncPending("p1")).resolves.toMatchObject({ synced: 0 });
            expect(server.editProject).not.toHaveBeenCalled();
            expect(postedMessages).toContainEqual({ type: "MB_HISTORY_CHANGED", projectId: "p1" });
        }
    );

    test("replays a stale attempt after another tab persisted a definitive rejection", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const store = new ProjectStorage({});
        const records = new Map();
        store.LocalStorage = {
            getItem: async key => records.get(key) ?? null,
            setItem: async (key, value) => records.set(key, value)
        };
        const draft = {
            id: "draft",
            status: "pending",
            attemptId: "old",
            reconcileBeforeRetry: true,
            timestamp: 1
        };
        const project = {
            GitRepoData: { repoName: "repo", hashedKey: "key" },
            commitDrafts: [draft]
        };
        await store.set(store.LocalStorageKey, { Projects: { p1: project } });
        await store.restore();
        manager.storage = store;
        await store.set(store.LocalStorageKey, {
            Projects: {
                p1: {
                    ...project,
                    commitDrafts: [
                        {
                            id: "draft",
                            status: "pending",
                            timestamp: 1
                        }
                    ]
                }
            }
        });
        server.editProject.mockImplementation((repo, key, data, msg, done) =>
            done({ success: true })
        );
        jest.spyOn(manager, "refreshCache").mockResolvedValue();
        await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
            synced: 1
        });
        expect(server.editProject).toHaveBeenCalledTimes(1);
    });

    test("retires an unmatched retry receipt only after the backup is replaced", async () => {
        const receipt = { projectId: "p1", id: "draft", attemptId: "held", outcome: "retry" };
        const key = manager._receiptKey("p1", receipt);
        localStorage.setItem(key, JSON.stringify(receipt));
        storage.get = jest.fn().mockResolvedValue({
            Projects: {
                p1: {
                    commitDrafts: [
                        {
                            id: "draft",
                            status: "pending",
                            attemptId: "held",
                            reconcileBeforeRetry: true
                        }
                    ]
                }
            }
        });
        await manager._flushSaveStatus("p1");
        expect(localStorage.getItem(key)).not.toBeNull();
        storage.get.mockResolvedValue({ Projects: { p1: { commitDrafts: [] } } });
        await manager._flushSaveStatus("p1");
        expect(localStorage.getItem(key)).toBeNull();
    });

    test("continues replay after a backup write failure with a durable synced receipt", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const store = new ProjectStorage({});
        const records = new Map();
        let failBackup = false;
        store.LocalStorage = {
            getItem: async key => records.get(key) ?? null,
            setItem: async (key, value) => {
                if (key === store.BackupStorageKey && failBackup) throw new Error("backup full");
                records.set(key, value);
            }
        };
        store.data = {
            Projects: {
                p1: {
                    GitRepoData: { repoName: "repo", hashedKey: "key" },
                    commitDrafts: [
                        { id: "a", data: "first", status: "pending", timestamp: 1 },
                        { id: "b", data: "second", status: "pending", timestamp: 2 }
                    ]
                }
            }
        };
        await store.save();
        await store.save();
        manager.storage = store;
        jest.spyOn(manager, "refreshCache").mockResolvedValue();
        server.editProject.mockImplementation((_repo, _key, data, _message, done) => {
            failBackup = true;
            done({ success: true, sha: data + "-sha" });
        });

        await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
            success: true,
            synced: 2
        });
        expect(server.editProject.mock.calls.map(call => call[2])).toEqual(["first", "second"]);
        expect(manager._pendingStatusWrites.size).toBe(0);
        const primary = await store.get(store.LocalStorageKey);
        for (const draft of primary.Projects.p1.commitDrafts) {
            const receipt = JSON.parse(localStorage.getItem(manager._receiptKey("p1", draft)));
            expect(receipt.outcome).toBe("synced");
        }

        // Recover the old snapshot while the backup slot is still unavailable for writes.
        records.delete(store.LocalStorageKey);
        await store.restore();
        await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
            success: true,
            synced: 0
        });
        expect(server.editProject).toHaveBeenCalledTimes(2);
        expect(store.data.Projects.p1.commitDrafts.map(draft => draft.status)).toEqual([
            "synced",
            "synced"
        ]);

        failBackup = false;
        await manager.syncPending("p1", "repo", "key");
        for (const draft of primary.Projects.p1.commitDrafts) {
            expect(localStorage.getItem(manager._receiptKey("p1", draft))).toBeNull();
            expect(localStorage.getItem(manager._replayKey("p1", draft))).toBeNull();
        }
    });

    test("reports completed uploads if the next rescan throws", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const project = storage.data.Projects.p1;
        project.commitDrafts = [{ id: "b", status: "pending", timestamp: 2 }];
        jest.spyOn(manager, "_syncPending")
            .mockImplementationOnce(async () => {
                project.commitDrafts.push({ id: "a", status: "pending", timestamp: 1 });
                return { success: false, synced: 1, error: "EARLIER_SAVE_PENDING" };
            })
            .mockRejectedValueOnce(new Error("disk full"));

        await expect(manager.syncPending("p1", "repo", "key")).rejects.toThrow("disk full");
        expect(postedMessages.filter(message => message.type === "MB_SYNC_COMPLETE")).toEqual([
            { type: "MB_SYNC_COMPLETE", synced: 1 }
        ]);
    });

    test("rescans newly merged earlier drafts without widening the original replay cutoff", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const project = storage.data.Projects.p1;
        project.commitDrafts = [{ id: "b", data: "second", status: "pending", timestamp: 2 }];
        storage.save.mockImplementationOnce(async () => {
            project.commitDrafts.push(
                { id: "a", data: "first", status: "pending", timestamp: 1 },
                { id: "c", data: "newer", status: "pending", timestamp: Date.now() + 60000 }
            );
        });
        server.editProject.mockImplementation((_repo, _key, _data, _message, done) =>
            done({ success: true })
        );
        jest.spyOn(manager, "refreshCache").mockResolvedValue();

        await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
            success: true,
            synced: 2
        });
        expect(server.editProject.mock.calls.map(call => call[2])).toEqual(["first", "second"]);
        expect(project.commitDrafts.find(draft => draft.id === "c").status).toBe("pending");
    });

    test("a foreground save rescans older merged drafts before uploading", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const project = storage.data.Projects.p1;
        project.commitDrafts = [{ id: "b", data: "B", status: "pending", timestamp: 2 }];
        const order = manager.reserveSave();
        storage.save.mockImplementationOnce(async () => {
            project.commitDrafts.push(
                { id: "a", data: "A", status: "pending", timestamp: 1 },
                { id: "d", data: "D", status: "pending", timestamp: order + 1 }
            );
        });
        const writes = [];
        server.editProject.mockImplementation((_repo, _key, data, _message, done) => {
            writes.push(data);
            done({ success: true });
        });
        jest.spyOn(manager, "refreshCache").mockResolvedValue();
        const commit = () =>
            manager.dispatchOnline("p1", "C", "new save", order, async () => {
                writes.push("C");
                return { success: true };
            });
        const fallback = jest.fn();

        await expect(
            manager.commitAfterPending("p1", "repo", "key", commit, order, fallback)
        ).resolves.toMatchObject({ success: true });
        expect(fallback).not.toHaveBeenCalled();
        expect(writes).toEqual(["A", "B", "C"]);
        expect(project.commitDrafts.find(draft => draft.id === "d").status).toBe("pending");
    });

    test.each([true, false])(
        "continues replay when backup fails after foreground preflight (confirmed: %s)",
        async confirmed => {
            await new Promise(resolve => setTimeout(resolve, 0));
            const store = new ProjectStorage({});
            const records = new Map();
            let failBackup = false;
            store.LocalStorage = {
                getItem: async key => records.get(key) ?? null,
                setItem: async (key, value) => {
                    if (key === store.BackupStorageKey && failBackup)
                        throw new Error("backup full");
                    records.set(key, value);
                }
            };
            store.data = {
                Projects: {
                    p1: { GitRepoData: { repoName: "repo", hashedKey: "key" }, commitDrafts: [] }
                }
            };
            await store.save();
            manager.storage = store;
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            server.editProject.mockImplementation((_repo, _key, _data, _message, done) =>
                done({ success: true })
            );

            await manager.dispatchOnline(
                "p1",
                "foreground",
                "save",
                1,
                async () => {
                    failBackup = true;
                    return confirmed ? { success: true } : { skipped: true };
                },
                "repo"
            );
            await store._saveQueue;
            await manager.saveDraft("p1", "later", "offline save");

            await manager.syncPending("p1", "repo", "key");

            expect(server.editProject.mock.calls.map(call => call[2])).toEqual(
                confirmed ? ["later"] : ["foreground", "later"]
            );
            expect(manager._pendingStatusWrites.size).toBe(0);
        }
    );

    test("retains the replay marker when saving a confirmed outcome fails", async () => {
        const draft = { id: "a", attemptId: "attempt-a", status: "synced", sha: "sha-a" };
        localStorage.setItem(manager._replayKey("p1", draft), draft.attemptId);
        storage.updateDraftStatus.mockRejectedValueOnce(new Error("backup write failed"));
        await expect(manager._persistOutcome("p1", draft, "synced")).rejects.toThrow(
            "backup write failed"
        );
        expect(localStorage.getItem(manager._replayKey("p1", draft))).toBe("attempt-a");
    });

    test("keeps a skipped save retryable when navigator goes offline during persistence", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const online = jest.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        try {
            const send = jest.fn();
            await manager.dispatchOnline("p1", "A", "first", 1, send);
            expect(send).not.toHaveBeenCalled();
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(server.editProject).not.toHaveBeenCalled();
            const draft = storage.data.Projects.p1.commitDrafts[0];
            expect(draft.reconcileBeforeRetry).toBeUndefined();
            online.mockReturnValue(true);
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            await manager.syncPending("p1", "repo", "key");
            expect(server.editProject).toHaveBeenCalledTimes(1);
        } finally {
            online.mockRestore();
        }
    });

    test.each(["project", "intent"])(
        "does not claim a skipped save if its %s disappears during persistence",
        async removed => {
            storage.save.mockResolvedValueOnce().mockImplementationOnce(async () => {
                if (removed === "project") delete storage.data.Projects.p1;
                else storage.data.Projects.p1.commitDrafts = [];
            });
            const send = jest.fn().mockResolvedValue({ skipped: true });
            await expect(manager.dispatchOnline("p1", "A", "save", 1, send)).resolves.toEqual({
                success: false,
                error: "LOCAL_COPY_NOT_KEPT"
            });
        }
    );

    test.each(["snapshot readback", "owner readback"])(
        "keeps an unsent replay retryable after %s fails",
        async phase => {
            await new Promise(resolve => setTimeout(resolve, 0));
            await manager.saveDraft("p1", "A", "save");
            let persisted;
            const save = async () => {
                persisted = JSON.parse(JSON.stringify(storage.data));
            };
            storage.save.mockImplementation(save);
            const original = Storage.prototype.getItem;
            let read;
            if (phase === "snapshot readback")
                storage.save.mockImplementationOnce(async () => {
                    await save();
                    throw new Error("verification");
                });
            else {
                let reads = 0;
                read = jest.spyOn(Storage.prototype, "getItem").mockImplementation(function (key) {
                    if (key.startsWith("mbGitReplay:") && ++reads === 2)
                        throw new Error("verification");
                    return original.call(this, key);
                });
            }
            try {
                await expect(manager.syncPending("p1", "repo", "key")).rejects.toThrow(
                    "verification"
                );
                expect(server.editProject).not.toHaveBeenCalled();
            } finally {
                read?.mockRestore();
            }
            expect(persisted.Projects.p1.commitDrafts[0].reconcileBeforeRetry).toBeUndefined();
            storage.data = persisted;
            server.editProject.mockImplementation((repo, key, data, msg, cb) =>
                cb({ success: true })
            );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
                synced: 1
            });
        }
    );

    test("restores only the confirmed intent after cleanup fails and the page reloads", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        let persisted;
        storage.save
            .mockImplementationOnce(async () => {
                persisted = JSON.parse(JSON.stringify(storage.data));
            })
            .mockRejectedValueOnce(new Error("quota"));
        await manager.dispatchOnline("p1", "A", "first", 1, async () => ({ success: true }));
        const receiptKey = manager._receiptKey("p1", persisted.Projects.p1.commitDrafts[0]);
        expect(localStorage.getItem(receiptKey)).not.toBeNull();
        storage.data = persisted;
        const reloaded = new OfflineCommitManager(storage, server);
        try {
            const next = jest.fn();
            await reloaded.commitAfterPending("p1", "repo", "key", next);
            expect(next).toHaveBeenCalledTimes(1);
            expect(storage.data.Projects.p1.commitDrafts).toEqual([]);
            expect(server.editProject).not.toHaveBeenCalled();
            expect(localStorage.getItem(receiptKey)).toBeNull();
        } finally {
            reloaded.destroy();
        }
    });

    test("a clock rollback across two reloads keeps a newer save behind the unconfirmed draft", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const clock = jest.spyOn(Date, "now").mockReturnValue(1000);
        const first = new OfflineCommitManager(storage, server);
        const second = new OfflineCommitManager(storage, server);
        try {
            await manager.saveDraft("p1", "A", "first", 5000, true);
            await first.saveDraft("p1", "B", "second");
            expect(storage.data.Projects.p1.commitDrafts[1].timestamp).toBeGreaterThan(5000);
            server.reconcileEditProject = jest.fn((repo, data, cb) =>
                cb({ success: false, error: "Bad Gateway", uncertain: true })
            );
            const fallback = jest.fn();
            await second.commitAfterPending(
                "p1",
                "repo",
                "key",
                jest.fn(),
                second.reserveSave(),
                fallback
            );
            expect(fallback).toHaveBeenCalledWith(
                expect.objectContaining({ message: "Bad Gateway", uncertain: true })
            );
            expect(server.editProject).not.toHaveBeenCalled();
        } finally {
            clock.mockRestore();
            first.destroy();
            second.destroy();
        }
    });

    test.each([true, false])(
        "intent failure keeps the queue until fallback completes: stored=%s",
        async stored => {
            storage.data.Projects.p1.GitRepoData.repoName = "repo";
            await new Promise(resolve => setTimeout(resolve, 0));
            const api = Object.create(ServerInterface.prototype);
            api.offlineManager = manager;
            manager.server = api;
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            const writes = [];
            api.editProject = jest.fn((repo, key, data, msg, cb) => {
                writes.push(data);
                cb({ success: true });
            });
            storage.save.mockRejectedValueOnce(new Error("quota"));
            let release, entered;
            const gate = new Promise(resolve => {
                release = resolve;
            });
            const started = new Promise(resolve => {
                entered = resolve;
            });
            storage.addCommitDraft.mockImplementationOnce(async (id, draft) => {
                entered();
                await gate;
                if (!stored) throw new Error("quota");
                storage.data.Projects[id].commitDrafts.push(draft);
                return true;
            });
            const result = jest.fn();
            const first = api.commitProject("p1", "repo", "key", "A", "first", result);
            const second = api.commitProject("p1", "repo", "key", "B", "second", jest.fn());
            await started;
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(writes).toEqual([]);
            release();
            await Promise.all([first, second]);
            expect(result).toHaveBeenCalledWith(
                expect.objectContaining({ success: stored, offline: true })
            );
            expect(writes).toEqual(stored ? ["A", "B"] : ["B"]);
        }
    );

    test.each(["synced", "offline", "rejected", "unknown"])(
        "recovers only known replay outcomes after reload: %s",
        async outcome => {
            await new Promise(resolve => setTimeout(resolve, 0));
            await manager.saveDraft("p1", "A", "first");
            let persisted;
            storage.save.mockImplementationOnce(async () => {
                persisted = JSON.parse(JSON.stringify(storage.data));
                if (outcome === "offline") manager._monitor.isOnline = false;
            });
            if (outcome === "synced")
                storage.updateDraftStatus.mockRejectedValueOnce(new Error("full"));
            else if (outcome !== "unknown") storage.save.mockRejectedValueOnce(new Error("full"));
            if (outcome !== "offline")
                server.editProject.mockImplementationOnce((repo, key, data, msg, cb) =>
                    cb({ success: outcome === "synced", uncertain: outcome === "unknown" })
                );
            const first = manager.syncPending("p1", "repo", "key");
            if (outcome === "unknown")
                await expect(first).resolves.toMatchObject({ uncertain: true });
            else await expect(first).rejects.toThrow("full");
            storage.data = persisted;
            const restored = new OfflineCommitManager(storage, server);
            try {
                server.reconcileEditProject = jest.fn((repo, data, cb) =>
                    cb({ success: false, uncertain: true })
                );
                server.editProject.mockImplementation((repo, key, data, msg, cb) =>
                    cb({ success: true })
                );
                jest.spyOn(restored, "refreshCache").mockResolvedValue();
                await restored.syncPending("p1", "repo", "key");
                expect(server.editProject).toHaveBeenCalledTimes(outcome === "rejected" ? 2 : 1);
                expect(server.reconcileEditProject).toHaveBeenCalledTimes(
                    outcome === "unknown" ? 1 : 0
                );
                expect(storage.data.Projects.p1.commitDrafts[0].status).toBe(
                    outcome === "unknown" ? "pending" : "synced"
                );
            } finally {
                restored.destroy();
            }
        }
    );

    test("old history cannot remove a later synced draft after a partial replay", async () => {
        storage.data.Projects.p1.GitRepoData.repoName = "repo";
        await new Promise(resolve => setTimeout(resolve, 0));
        await manager.saveDraft("p1", "B", "same");
        await manager.saveDraft("p1", "C", "later");
        let reply;
        server.getCommitHistory.mockImplementation((repo, cb) => {
            reply = cb;
        });
        const history = manager.refreshCache("p1", "repo");
        server.editProject.mockImplementation((repo, key, data, msg, cb) =>
            cb({ success: data === "B" })
        );
        await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
            success: false,
            synced: 1
        });
        reply({ success: true, data: [{ sha: "A", message: "same" }] });
        await history;
        expect(storage.removeSyncedDrafts).not.toHaveBeenCalled();
        expect(storage.data.Projects.p1.commitDrafts[0]).toMatchObject({
            status: "synced",
            data: "B"
        });
    });

    test("a delayed history request neither blocks the next write nor replaces newer history", async () => {
        storage.data.Projects.p1.GitRepoData.repoName = "repo";
        await new Promise(resolve => setTimeout(resolve, 0));
        await manager.saveDraft("p1", "A", "first");
        server.editProject.mockImplementation((repo, key, data, msg, cb) => cb({ success: true }));
        const replies = [];
        server.getCommitHistory.mockImplementation((repo, cb) => replies.push(cb));
        const next = jest.fn();
        await manager.commitAfterPending("p1", "repo", "key", next);
        expect(next).toHaveBeenCalledTimes(1);
        const latest = manager.refreshCache("p1", "repo");
        replies[1]({ success: true, data: [{ sha: "new" }] });
        await latest;
        replies[0]({ success: true, data: [{ sha: "old" }] });
        await Promise.resolve();
        expect(storage.setCachedCommits).toHaveBeenCalledTimes(1);
        expect(storage.data.Projects.p1.cachedCommits[0].sha).toBe("new");
    });

    test("a skipped foreground write stays retryable across failed cleanup and reload", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        let persisted;
        storage.save
            .mockImplementationOnce(async () => {
                persisted = JSON.parse(JSON.stringify(storage.data));
            })
            .mockRejectedValueOnce(new Error("full"));
        await manager.dispatchOnline("p1", "A", "first", 1, async () => ({ skipped: true }));
        storage.data = persisted;
        const restored = new OfflineCommitManager(storage, server);
        try {
            server.editProject.mockImplementation((repo, key, data, msg, cb) =>
                cb({ success: true })
            );
            jest.spyOn(restored, "refreshCache").mockResolvedValue();
            await restored.syncPending("p1", "repo", "key");
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("synced");
        } finally {
            restored.destroy();
        }
    });

    test("journals a successful replay before its IndexedDB status write completes", async () => {
        const binding = storage.data.Projects.p1.GitRepoData;
        await manager.saveDraft("p1", "blocks", "Draft");
        server.editProject.mockImplementation((_repo, _key, _data, _message, done) =>
            done({ success: true, sha: "synced-sha" })
        );
        server.getCommitHistory.mockImplementation((_repo, done) =>
            done({ success: true, data: [] })
        );
        let release;
        const started = new Promise(resolve => {
            storage.updateDraftStatus.mockImplementationOnce(
                (_id, _draft, _status, _sha, receipt) =>
                    new Promise(finish => {
                        release = finish;
                        resolve(receipt);
                    })
            );
        });
        const syncing = manager.syncPending("p1", binding.repoName, binding.hashedKey);
        const receipt = await started;
        const key = manager._receiptKey("p1", receipt);
        expect(JSON.parse(localStorage.getItem(key))).toMatchObject({
            outcome: "synced",
            sha: "synced-sha"
        });
        release();
        await expect(syncing).resolves.toMatchObject({ synced: 1 });
        expect(localStorage.getItem(key)).toBeNull();
    });

    test("keeps a skipped foreground intent bound to its original repository", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        const project = storage.data.Projects.p1;
        storage.save.mockImplementationOnce(async () => {
            project.GitRepoData = { repoName: "replacement", hashedKey: "replacement-key" };
        });
        await manager.dispatchOnline(
            "p1",
            "old project data",
            "save",
            1,
            async () => ({ skipped: true }),
            "original"
        );
        expect(project.commitDrafts[0]).toMatchObject({ repoName: "original", status: "pending" });
        await manager.syncPending("p1", "replacement", "replacement-key");
        expect(server.editProject).not.toHaveBeenCalled();
    });

    test("does not drain an unbound draft to a foreground request's old repository", async () => {
        const project = storage.data.Projects.p1;
        project.GitRepoData.repoName = "old";
        await manager.saveDraft("p1", "legacy draft", "old save");
        let release;
        let entered;
        const started = new Promise(resolve => {
            entered = resolve;
        });
        const hold = manager._queueProjectOperation(
            "p1",
            () =>
                new Promise(resolve => {
                    release = resolve;
                    entered();
                })
        );
        await Promise.race([
            started,
            hold.then(() => {
                throw new Error("The queued operation settled before starting");
            })
        ]);
        const commit = jest.fn();
        const save = manager.commitAfterPending(
            "p1",
            "old",
            "key",
            commit,
            manager.reserveSave(),
            undefined,
            () => project.GitRepoData.repoName === "old"
        );
        project.GitRepoData.repoName = "replacement";
        release();
        await hold;
        await expect(save).resolves.toMatchObject({ error: "SAVE_REPOSITORY_CHANGED" });
        expect(server.editProject).not.toHaveBeenCalled();
        expect(commit).not.toHaveBeenCalled();
        expect(project.commitDrafts[0].status).toBe("pending");
    });

    test("a repository change detected under the write lock cannot send or trigger a stale cleanup", async () => {
        storage.save.mockRejectedValueOnce(
            Object.assign(new Error("rebound"), { code: "SAVE_REPOSITORY_CHANGED" })
        );
        const send = jest.fn();
        await expect(manager.dispatchOnline("p1", "A", "save", 1, send, "repo")).resolves.toEqual({
            success: false,
            error: "SAVE_REPOSITORY_CHANGED"
        });
        expect(send).not.toHaveBeenCalled();
        expect(storage.save).toHaveBeenCalledTimes(1);
        expect(storage.data.Projects.p1.commitDrafts).toEqual([]);
        expect(localStorage.length).toBe(0);
    });

    test.each(["foreground", "replay"])("does not send a detached %s intent", async mode => {
        await new Promise(resolve => setTimeout(resolve, 0));
        if (mode === "replay") await manager.saveDraft("p1", "A", "first");
        storage.save.mockImplementationOnce(async () => {
            delete storage.data.Projects.p1;
        });
        const send = jest.fn();
        if (mode === "foreground")
            await expect(manager.dispatchOnline("p1", "A", "first", 1, send)).rejects.toThrow(
                "Project changed"
            );
        else
            await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
                success: false
            });
        if (mode === "replay")
            expect(storage.save).toHaveBeenLastCalledWith(
                expect.objectContaining({ projectId: "p1", outcome: "retry" })
            );
        expect(send).not.toHaveBeenCalled();
        expect(server.editProject).not.toHaveBeenCalled();
    });

    test.each(["project", "intent"])(
        "does not claim a local copy when %s disappears during an uncertain upload",
        async removed => {
            await new Promise(resolve => setTimeout(resolve, 0));
            const send = async () => {
                if (removed === "project") delete storage.data.Projects.p1;
                else storage.data.Projects.p1.commitDrafts = [];
                throw new Error("lost acknowledgement");
            };
            await expect(manager.dispatchOnline("p1", "A", "save", 1, send)).resolves.toEqual({
                success: false,
                uncertain: true,
                error: "LOCAL_COPY_NOT_KEPT"
            });
        }
    );

    test("skips a project deleted while an earlier reconnect upload finishes", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        storage.data.Projects.p1.commitDrafts = [{ id: "a", status: "pending" }];
        storage.data.Projects.p2 = {
            GitRepoData: { repoName: "second", hashedKey: "key" },
            commitDrafts: [{ id: "b", status: "pending" }]
        };
        const sync = jest.spyOn(manager, "syncPending").mockImplementation(async () => {
            delete storage.data.Projects.p2;
            return { success: true, synced: 1 };
        });
        await expect(manager.triggerSync()).resolves.toBeUndefined();
        expect(sync).toHaveBeenCalledTimes(1);
    });

    test("failed intent persistence prevents dispatch and leaves no phantom write", async () => {
        const send = jest.fn();
        storage.save.mockRejectedValueOnce(new Error("quota"));
        await expect(manager.dispatchOnline("p1", "A", "first", 1, send)).rejects.toThrow("quota");
        expect(send).not.toHaveBeenCalled();
        expect(storage.data.Projects.p1.commitDrafts).toEqual([]);
    });

    test("reconnect during intent cleanup schedules one more pass", async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
        await manager.saveDraft("p1", "A", "first");
        storage.save
            .mockImplementationOnce(async () => {
                manager._monitor.isOnline = false;
            })
            .mockImplementationOnce(async () => {
                manager._monitor.isOnline = true;
                await manager._onOnline();
                await manager._onOnline();
            });
        server.editProject.mockImplementation((repo, key, data, message, cb) =>
            cb({ success: true })
        );
        jest.spyOn(manager, "refreshCache").mockResolvedValue();
        await manager._onOnline();
        expect(server.editProject).toHaveBeenCalledTimes(1);
        expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("synced");
    });

    describe("Syncing Pending Commits", () => {
        test("keeps an offline snapshot local if its repository has changed", async () => {
            await manager.saveDraft("p1", "song", "save", 5, false, "original");
            await expect(manager.syncPending("p1", "replacement", "key")).resolves.toEqual({
                success: true,
                synced: 0
            });
            expect(server.editProject).not.toHaveBeenCalled();
            expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("pending");
            await expect(
                manager.commitAfterPending("p1", "replacement", "key", async () => ({
                    success: true
                }))
            ).resolves.toEqual({ success: true });
        });

        test("discards history when a project is rebound during the fetch", async () => {
            let reply;
            server.getCommitHistory.mockImplementation((repo, callback) => {
                reply = callback;
            });
            const result = manager.refreshCache(
                "p1",
                storage.data.Projects.p1.GitRepoData.repoName
            );
            storage.data.Projects.p1.GitRepoData.repoName = "replacement";
            reply({ success: true, data: [{ sha: "old", message: "old" }] });
            await result;
            expect(storage.setCachedCommits).not.toHaveBeenCalled();
            expect(storage.removeSyncedDrafts).not.toHaveBeenCalled();
        });
        test.each(["unreadable success", "gateway error", "ownership rejection"])(
            "never advances a newer write on an unconfirmed replay: %s",
            async scenario => {
                await new Promise(resolve => setTimeout(resolve, 0));
                const originalFetch = global.fetch;
                try {
                    const api = Object.create(ServerInterface.prototype);
                    api.BaseURL = "https://example.test";
                    api.RequestTimeout = 100;
                    api.ConnectionFailureData = {
                        success: false,
                        error: "ERROR_CONNECTION_FAILURE"
                    };
                    api._initCache = jest.fn().mockResolvedValue();
                    api.cacheManager = { cacheProject: jest.fn().mockResolvedValue() };
                    manager.server = api;
                    jest.spyOn(manager, "refreshCache").mockResolvedValue();
                    global.fetch = jest.fn().mockResolvedValueOnce(
                        scenario === "unreadable success"
                            ? {
                                  ok: true,
                                  status: 200,
                                  json: async () => {
                                      throw new SyntaxError("Truncated JSON");
                                  }
                              }
                            : {
                                  ok: false,
                                  status: scenario === "ownership rejection" ? 403 : 502,
                                  text: async () => JSON.stringify({ message: "rejected edit" })
                              }
                    );
                    await manager.saveDraft("p1", "A", "older");
                    const newer = jest.fn();
                    await expect(
                        manager.commitAfterPending("p1", "repo", "key", newer)
                    ).rejects.toThrow();
                    expect(newer).not.toHaveBeenCalled();
                    const draft = storage.data.Projects.p1.commitDrafts[0];
                    expect(draft.status).toBe("pending");
                    expect(draft.reconcileBeforeRetry).toBe(
                        scenario === "ownership rejection" ? undefined : true
                    );
                    global.fetch.mockResolvedValue({
                        ok: true,
                        status: 200,
                        json: async () => ({ message: "Project updated successfully" })
                    });
                    if (scenario === "ownership rejection") {
                        await manager.commitAfterPending("p1", "repo", "fixed-key", newer);
                        expect(draft.status).toBe("synced");
                        expect(newer).toHaveBeenCalledTimes(1);
                        expect(global.fetch).toHaveBeenCalledTimes(2);
                    } else {
                        await expect(
                            manager.commitAfterPending("p1", "repo", "key", newer)
                        ).rejects.toThrow("EDIT_RESULT_UNCERTAIN");
                        expect(newer).not.toHaveBeenCalled();
                        expect(global.fetch).toHaveBeenCalledTimes(1);
                    }
                } finally {
                    global.fetch = originalFetch;
                }
            }
        );

        test("retries a rejected replay after its 403 response body stalls", async () => {
            jest.useFakeTimers();
            const originalFetch = global.fetch;
            try {
                jest.spyOn(manager, "_onOnline").mockResolvedValue();
                const api = Object.create(ServerInterface.prototype);
                api.BaseURL = "https://example.test";
                api.RequestTimeout = 10;
                api._initCache = jest.fn().mockResolvedValue();
                api.cacheManager = { cacheProject: jest.fn().mockResolvedValue() };
                manager.server = api;
                jest.spyOn(manager, "refreshCache").mockResolvedValue();
                global.fetch = jest
                    .fn()
                    .mockImplementationOnce((url, { signal }) =>
                        Promise.resolve({
                            ok: false,
                            status: 403,
                            text: () =>
                                new Promise((resolve, reject) =>
                                    signal.addEventListener("abort", () =>
                                        reject(new DOMException("aborted", "AbortError"))
                                    )
                                )
                        })
                    )
                    .mockResolvedValue({
                        ok: true,
                        json: async () => ({ message: "Project updated successfully" })
                    });
                await manager.saveDraft("p1", "A", "save");
                const first = manager.syncPending("p1", "repo", "wrong-key");
                await jest.advanceTimersByTimeAsync(10);
                const outcome = await first;
                expect(outcome).toMatchObject({ success: false, error: "HTTP_403" });
                expect(
                    storage.data.Projects.p1.commitDrafts[0].reconcileBeforeRetry
                ).toBeUndefined();
                expect(await manager.syncPending("p1", "repo", "fixed-key")).toMatchObject({
                    success: true,
                    synced: 1
                });
                expect(global.fetch).toHaveBeenCalledTimes(2);
                expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("synced");
            } finally {
                global.fetch = originalFetch;
                jest.useRealTimers();
            }
        });

        test("a rejected replay can retry once both cleanup stores recover", async () => {
            await manager.saveDraft("p1", "A", "first");
            storage.save.mockResolvedValueOnce().mockRejectedValueOnce(new Error("quota"));
            const original = Storage.prototype.setItem;
            const write = jest
                .spyOn(Storage.prototype, "setItem")
                .mockImplementation(function (key, value) {
                    if (
                        key.startsWith("mbGitFinishedIntent:p1") &&
                        JSON.parse(value).outcome !== "pending"
                    ) {
                        throw new Error("denied");
                    }
                    original.call(this, key, value);
                });
            server.editProject.mockImplementationOnce((repo, key, data, msg, cb) =>
                cb({ success: false, status: 403 })
            );
            try {
                await expect(manager.syncPending("p1", "repo", "key")).rejects.toThrow("quota");
            } finally {
                write.mockRestore();
            }
            server.editProject.mockImplementationOnce((repo, key, data, msg, cb) =>
                cb({ success: true })
            );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
                synced: 1
            });
            expect(storage.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    projectId: "p1",
                    outcome: "retry",
                    attemptId: expect.any(String)
                })
            );
            expect(server.editProject).toHaveBeenCalledTimes(2);
        });

        test("keeps an acknowledged replay receipt when only reserved storage is available", async () => {
            await manager.saveDraft("p1", "A", "first");
            const write = Storage.prototype.setItem;
            let held;
            storage.save.mockImplementationOnce(async () => {
                held = JSON.parse(JSON.stringify(storage.data));
            });
            storage.updateDraftStatus.mockRejectedValueOnce(new Error("disk full"));
            const sha = "a".repeat(40);
            server.editProject.mockImplementationOnce((repo, key, data, msg, cb) => {
                jest.spyOn(Storage.prototype, "setItem").mockImplementation(
                    function (storageKey, value) {
                        if (value.length > (this.getItem(storageKey)?.length || 0))
                            throw new Error("quota");
                        write.call(this, storageKey, value);
                    }
                );
                cb({ success: true, sha });
            });
            try {
                await expect(manager.syncPending("p1", "repo", "key")).rejects.toThrow("disk full");
                const key = manager._receiptKey("p1", held.Projects.p1.commitDrafts[0]);
                expect(JSON.parse(localStorage.getItem(key))).toMatchObject({
                    outcome: "synced",
                    sha,
                    repoName: "repo"
                });
                storage.data = held;
                const restored = new OfflineCommitManager(storage, server);
                try {
                    await restored.syncPending("p1", "repo", "key");
                    expect(server.editProject).toHaveBeenCalledTimes(1);
                    expect(held.Projects.p1.commitDrafts[0]).toMatchObject({
                        status: "synced",
                        sha
                    });
                } finally {
                    restored.destroy();
                }
            } finally {
                jest.restoreAllMocks();
            }
        });

        test.each([false, true])(
            "preserves a rejected snapshot before sending a corrected save (storage retry: %s)",
            async failFirstCopy => {
                await new Promise(resolve => setTimeout(resolve, 0));
                const store = new ProjectStorage({});
                const records = new Map();
                let failCopy = failFirstCopy;
                store.LocalStorage = {
                    getItem: async key => records.get(key) ?? null,
                    setItem: async (key, value) => {
                        if (
                            failCopy &&
                            key === store.LocalStorageKey &&
                            value.includes("rejected-save:")
                        ) {
                            failCopy = false;
                            throw new Error("disk full");
                        }
                        records.set(key, value);
                    }
                };
                store.data = {
                    Projects: {
                        p1: {
                            ProjectName: "Song",
                            GitRepoData: { repoName: "repo", hashedKey: "key" },
                            commitDrafts: []
                        }
                    }
                };
                await store.save();
                manager.storage = store;
                await manager.saveDraft("p1", "A", "rejected");
                const writes = [];
                server.editProject.mockImplementationOnce((_repo, _key, data, _message, done) => {
                    writes.push(data);
                    done({ success: false, status: 400 });
                });
                jest.spyOn(manager, "refreshCache").mockResolvedValue();
                const saveCorrected = () => {
                    const order = manager.reserveSave();
                    const commit = () =>
                        manager.dispatchOnline("p1", "B", "corrected", order, async () => {
                            writes.push("B");
                            return { success: true };
                        });
                    return manager.commitAfterPending("p1", "repo", "key", commit, order);
                };
                if (failFirstCopy) {
                    await expect(saveCorrected()).rejects.toThrow("disk full");
                    expect(writes).toEqual(["A"]);
                }
                await expect(saveCorrected()).resolves.toMatchObject({ success: true });
                expect(writes).toEqual(["A", "B"]);
                for (const key of [store.LocalStorageKey, store.BackupStorageKey]) {
                    const { p1, ...copies } = (await store.get(key)).Projects;
                    expect(p1.commitDrafts.some(draft => draft.data === "A")).toBe(false);
                    expect(Object.values(copies)).toEqual([
                        expect.objectContaining({
                            ProjectName: "Song - Rejected save",
                            ProjectData: "A",
                            GitRepoData: null
                        })
                    ]);
                }
            }
        );

        test.each(["mbGitFinishedIntent:", "mbGitReplay:"])(
            "holds replay when its preflight write fails: %s",
            async prefix => {
                await manager.saveDraft("p1", "A", "first");
                const original = Storage.prototype.setItem;
                const write = jest
                    .spyOn(Storage.prototype, "setItem")
                    .mockImplementation(function (key, value) {
                        if (key.startsWith(prefix)) throw new Error("quota");
                        original.call(this, key, value);
                    });
                try {
                    await expect(manager.syncPending("p1", "repo", "key")).rejects.toThrow("quota");
                    expect(server.editProject).not.toHaveBeenCalled();
                    expect(
                        storage.data.Projects.p1.commitDrafts[0].reconcileBeforeRetry
                    ).toBeUndefined();
                } finally {
                    write.mockRestore();
                }
            }
        );

        test("checks for another tab's replay during intent persistence", async () => {
            await manager.saveDraft("p1", "A", "first");
            const draft = storage.data.Projects.p1.commitDrafts[0];
            const key = "mbGitReplay:p1:" + draft.id;
            storage.save.mockImplementationOnce(async () => {
                localStorage.setItem(key, "other");
            });
            server.reconcileEditProject = jest.fn((repo, data, cb) =>
                cb({ success: false, uncertain: true })
            );
            await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
                uncertain: true
            });
            expect(server.editProject).not.toHaveBeenCalled();
            expect(draft.attemptId).toBe("other");
            expect(localStorage.getItem(key)).toBe("other");
        });

        test("does not dispatch replay until its intent is durably recorded", async () => {
            await manager.saveDraft("p1", "A", "first");
            storage.save.mockRejectedValueOnce(new Error("disk full"));
            await expect(manager.syncPending("p1", "repo", "key")).rejects.toThrow("disk full");
            expect(server.editProject).not.toHaveBeenCalled();
            expect(storage.data.Projects.p1.commitDrafts[0].reconcileBeforeRetry).toBeUndefined();
        });

        test("keeps replay retryable when connectivity disappears while its intent is saving", async () => {
            await manager.saveDraft("p1", "A", "first");
            storage.save.mockImplementationOnce(async () => {
                manager._monitor.isOnline = false;
            });
            expect(await manager.syncPending("p1", "repo", "key")).toMatchObject({
                success: false
            });
            expect(server.editProject).not.toHaveBeenCalled();
            expect(storage.data.Projects.p1.commitDrafts[0].reconcileBeforeRetry).toBeUndefined();
            expect(storage.save).toHaveBeenCalledTimes(2);
            manager._monitor.isOnline = true;
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            expect(await manager.syncPending("p1", "repo", "key")).toMatchObject({ success: true });
            expect(server.editProject).toHaveBeenCalledTimes(1);
        });

        test.each([true, false])(
            "reconciles after reload without resending when another tab saved stale data=%s",
            async stale => {
                await manager.saveDraft("p1", "A", "first");
                const original = JSON.parse(JSON.stringify(storage.data));
                let persisted;
                storage.save.mockImplementation(async () => {
                    persisted = JSON.parse(JSON.stringify(storage.data));
                });
                server.editProject.mockImplementation((repo, key, data, message, cb) => {
                    expect(persisted.Projects.p1.commitDrafts[0].reconcileBeforeRetry).toBe(true);
                    cb({ success: false, error: "ERROR_CONNECTION_FAILURE", uncertain: true });
                });
                expect(await manager.syncPending("p1", "repo", "key")).toMatchObject({
                    success: false
                });
                storage.data = stale ? original : JSON.parse(JSON.stringify(persisted));
                const restored = new OfflineCommitManager(storage, server);
                jest.spyOn(restored, "_onOnline").mockResolvedValue();
                jest.spyOn(restored, "refreshCache").mockResolvedValue();
                server.reconcileEditProject = jest.fn((repo, data, cb) => cb({ success: true }));
                try {
                    expect(await restored.syncPending("p1", "repo", "key")).toMatchObject({
                        success: true
                    });
                    expect(server.reconcileEditProject).toHaveBeenCalledTimes(1);
                    expect(server.editProject).toHaveBeenCalledTimes(1);
                } finally {
                    restored.destroy();
                }
            }
        );

        test("reconnect flushes a status-only write without uploading the draft again", async () => {
            await manager.saveDraft("p1", "A", "first");
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            storage.updateDraftStatus.mockRejectedValueOnce(new Error("disk full"));
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await expect(manager.syncPending("p1", "repo", "key")).rejects.toThrow("disk full");
            const before = storage.save.mock.calls.length;
            await manager._onOnline();
            expect(storage.save).toHaveBeenCalledTimes(before + 1);
            expect(manager._pendingStatusWrites.has("p1")).toBe(false);
            expect(server.editProject).toHaveBeenCalledTimes(1);
        });

        test("retains an uncertain request marker in a newly saved offline draft", async () => {
            await manager.saveDraft("p1", "A", "save", manager.reserveSave(), true);
            expect(storage.data.Projects.p1.commitDrafts[0].reconcileBeforeRetry).toBe(true);
        });

        test.each([false, true])(
            "orders restored drafts before current-session requests: %s",
            async reversed => {
                await manager.saveDraft("p1", "new1", "new1");
                await manager.saveDraft("p1", "new2", "new2");
                storage.data.Projects.p1.commitDrafts.push(
                    { id: "old2", timestamp: 2, status: "pending", data: "old2" },
                    { id: "old1", timestamp: 1, status: "pending", data: "old1" }
                );
                if (reversed) storage.data.Projects.p1.commitDrafts.reverse();
                server.editProject.mockImplementation((repo, key, data, message, cb) =>
                    cb({ success: true })
                );
                jest.spyOn(manager, "refreshCache").mockResolvedValue();
                await manager.syncPending("p1", "repo", "key");
                expect(server.editProject.mock.calls.map(call => call[2])).toEqual([
                    "old1",
                    "old2",
                    "new1",
                    "new2"
                ]);
            }
        );

        test("settles the queued fallback when persisting a replay status rejects", async () => {
            await manager.saveDraft("p1", "A", "first");
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            storage.updateDraftStatus.mockRejectedValueOnce(new Error("disk full"));
            const fallback = jest.fn().mockResolvedValue("saved locally");
            const save = jest.fn();
            await expect(
                manager.commitAfterPending(
                    "p1",
                    "repo",
                    "key",
                    save,
                    manager.reserveSave(),
                    fallback
                )
            ).resolves.toBe("saved locally");
            expect(fallback).toHaveBeenCalledWith(
                expect.objectContaining({ message: "disk full" })
            );
            expect(save).not.toHaveBeenCalled();
            expect(manager._pendingStatusWrites.has("p1")).toBe(true);
        });

        test("keeps the barrier closed until an uploaded draft's status is durable", async () => {
            await manager.saveDraft("p1", "A", "first");
            let persisted = JSON.parse(JSON.stringify(storage.data));
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            storage.updateDraftStatus.mockRejectedValueOnce(new Error("disk full"));
            storage.save
                .mockResolvedValueOnce()
                .mockRejectedValueOnce(new Error("still full"))
                .mockImplementation(async () => {
                    persisted = JSON.parse(JSON.stringify(storage.data));
                });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            const save = jest.fn();
            await expect(manager.commitAfterPending("p1", "repo", "key", save)).rejects.toThrow(
                "disk full"
            );
            await expect(manager.commitAfterPending("p1", "repo", "key", save)).rejects.toThrow(
                "still full"
            );
            expect(save).not.toHaveBeenCalled();
            expect(persisted.Projects.p1.commitDrafts[0].status).toBe("pending");
            await manager.commitAfterPending("p1", "repo", "key", save);
            expect(persisted.Projects.p1.commitDrafts[0].status).toBe("synced");
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(save).toHaveBeenCalledTimes(1);
            expect(manager._pendingStatusWrites.size).toBe(0);
        });

        test("notifies completed replay progress if persisting a later intent fails", async () => {
            await manager.saveDraft("p1", "A", "first");
            await manager.saveDraft("p1", "C", "second");
            server.editProject
                .mockImplementationOnce((repo, key, data, message, cb) => cb({ success: true }))
                .mockImplementationOnce((repo, key, data, message, cb) =>
                    cb({ success: false, error: "ERROR_CONNECTION_FAILURE", uncertain: true })
                );
            storage.save.mockResolvedValueOnce().mockRejectedValueOnce(new Error("disk full"));
            const save = jest.fn();
            await expect(manager.commitAfterPending("p1", "repo", "key", save)).rejects.toThrow(
                "disk full"
            );
            expect(save).not.toHaveBeenCalled();
            expect(postedMessages).toContainEqual({ type: "MB_SYNC_COMPLETE", synced: 1 });
        });

        test("reconnect includes earlier fallbacks but excludes later saves", async () => {
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            const order = manager.reserveSave();
            let release;
            const pause = new Promise(resolve => {
                release = resolve;
            });
            const first = manager.commitAfterPending(
                "p1",
                "repo",
                "key",
                async () => {
                    await pause;
                    await manager.saveDraft("p1", "A", "first", order);
                },
                order
            );
            await manager.saveDraft("p1", "C", "newer");
            const sync = manager.syncPending("p1", "repo", "key");
            await manager.saveDraft("p1", "D", "after reconnect");
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            release();
            await Promise.all([first, sync]);
            expect(server.editProject.mock.calls.map(call => call[2])).toEqual(["A", "C"]);
            expect(storage.data.Projects.p1.commitDrafts.find(d => d.data === "D").status).toBe(
                "pending"
            );
        });

        test("notifies history when status reaches memory but persistence fails", async () => {
            server.editProject.mockImplementation((repo, key, data, message, cb) =>
                cb({ success: true })
            );
            await manager.saveDraft("p1", "A", "first");
            storage.updateDraftStatus.mockImplementationOnce(async (id, draftId) => {
                storage.data.Projects[id].commitDrafts.find(d => d.id === draftId).status =
                    "synced";
                throw new Error("disk full");
            });
            const save = jest.fn();
            await expect(manager.commitAfterPending("p1", "repo", "key", save)).rejects.toThrow(
                "disk full"
            );
            expect(save).not.toHaveBeenCalled();
            expect(postedMessages).toContainEqual({ type: "MB_SYNC_COMPLETE", synced: 1 });
        });

        test("reconciles an uncertain replay before sending any newer snapshot", async () => {
            await manager.saveDraft("p1", "A", "first");
            storage.save = jest.fn().mockResolvedValue();
            server.editProject.mockImplementationOnce((repo, key, data, message, cb) =>
                cb({
                    success: false,
                    error: "ERROR_CONNECTION_FAILURE",
                    uncertain: true
                })
            );
            const save = jest.fn();
            await expect(manager.commitAfterPending("p1", "repo", "key", save)).rejects.toThrow();
            expect(storage.data.Projects.p1.commitDrafts[0].reconcileBeforeRetry).toBe(true);
            server.reconcileEditProject = jest.fn((repo, data, cb) =>
                cb({
                    success: false,
                    error: "EDIT_RESULT_UNCERTAIN",
                    uncertain: true
                })
            );
            await expect(manager.commitAfterPending("p1", "repo", "key", save)).rejects.toThrow(
                "EDIT_RESULT_UNCERTAIN"
            );
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(save).not.toHaveBeenCalled();
            server.reconcileEditProject.mockImplementation((repo, data, cb) =>
                cb({ success: true })
            );
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await manager.commitAfterPending("p1", "repo", "key", save);
            expect(save).toHaveBeenCalledTimes(1);
            expect(server.editProject).toHaveBeenCalledTimes(1);
        });

        test("keeps newer writes blocked when matching remote content predates a timed-out PUT", async () => {
            await manager.saveDraft("p1", [["A"]], "first");
            const read = jest.fn().mockResolvedValue({
                content: window.btoa(encodeURIComponent(JSON.stringify([["A"]])))
            });
            server._get = read;
            server.reconcileEditProject = ServerInterface.prototype.reconcileEditProject;
            server.editProject.mockImplementationOnce((repo, key, data, message, cb) =>
                cb({ success: false, error: "ERROR_CONNECTION_FAILURE", uncertain: true })
            );
            await manager.syncPending("p1", "repo", "key");
            const newerSave = jest.fn();
            for (let attempt = 0; attempt < 2; attempt++) {
                await expect(
                    manager.commitAfterPending("p1", "repo", "key", newerSave)
                ).rejects.toThrow("EDIT_RESULT_UNCERTAIN");
            }
            expect(newerSave).not.toHaveBeenCalled();
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(read).not.toHaveBeenCalled();
            expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("pending");
        });

        test("keeps a newer online save behind an in-progress offline sync", async () => {
            storage.data.Projects.p1.commitDrafts = [
                { id: "a1", data: "A1", timestamp: 1, status: "pending" },
                { id: "a2", data: "A2", timestamp: 2, status: "pending" }
            ];
            const writes = [];
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            let entered, release;
            const paused = new Promise(resolve => {
                release = resolve;
            });
            const started = new Promise(resolve => {
                entered = resolve;
            });
            storage.updateDraftStatus.mockImplementation(async (id, draftId) => {
                storage.data.Projects[id].commitDrafts.find(draft => draft.id === draftId).status =
                    "synced";
                if (draftId === "a1") {
                    entered();
                    await paused;
                }
            });
            const syncing = manager.syncPending("p1", "repo", "key");
            await started;
            const saving = manager.commitAfterPending("p1", "repo", "key", () => {
                writes.push("B");
            });
            await Promise.resolve();
            expect(writes).toEqual(["A1"]);
            release();
            await Promise.all([syncing, saving]);
            expect(writes).toEqual(["A1", "A2", "B"]);
            expect(manager._projectOperations.size).toBe(0);
        });

        test("does not send a new snapshot when pending drafts fail, and permits retry", async () => {
            storage.data.Projects.p1.commitDrafts = [
                { id: "a1", data: "A1", timestamp: 1, status: "pending" }
            ];
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                callback({ success: false, error: "unavailable" });
            });
            const save = jest.fn();
            await expect(manager.commitAfterPending("p1", "repo", "key", save)).rejects.toThrow(
                "unavailable"
            );
            expect(save).not.toHaveBeenCalled();
            server.editProject.mockImplementation((repo, key, data, message, callback) =>
                callback({ success: true })
            );
            await manager.commitAfterPending("p1", "repo", "key", save);
            expect(save).toHaveBeenCalledTimes(1);
        });

        test("keeps drafts made after an online save behind that save", async () => {
            storage.data.Projects.p1.commitDrafts = [
                { id: "a1", data: "A1", timestamp: 1, status: "pending" }
            ];
            const writes = [];
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            jest.spyOn(manager, "refreshCache").mockImplementation(async () => {
                if (writes.length === 1)
                    storage.data.Projects.p1.commitDrafts.push({
                        id: "a2",
                        data: "A2",
                        timestamp: 2,
                        status: "pending"
                    });
            });
            await manager.commitAfterPending("p1", "repo", "key", () => {
                writes.push("B");
            });
            expect(writes).toEqual(["A1", "B"]);
            await manager.syncPending("p1", "repo", "key");
            expect(writes).toEqual(["A1", "B", "A2"]);
        });

        test("history cache failure after syncing does not block the next online save", async () => {
            await manager.saveDraft("p1", "A", "older");
            const writes = [];
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            jest.spyOn(manager, "refreshCache").mockRejectedValue(new Error("cache unavailable"));
            await manager.commitAfterPending("p1", "repo", "key", () => writes.push("B"));
            expect(writes).toEqual(["A", "B"]);
            expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("synced");
        });

        test.each(["edit", "sync"])(
            "serializes commitProject fallback after a %s failure",
            async failure => {
                storage.data.Projects.p1.GitRepoData.repoName = "repo";
                const api = Object.create(ServerInterface.prototype);
                api.Planet = { ProjectStorage: storage };
                api.offlineManager = manager;
                const writes = [];
                let failFirst;
                let editStarted;
                const started = new Promise(resolve => {
                    editStarted = resolve;
                });
                api.editProject = jest.fn((repo, key, data, message, callback) => {
                    if (!failFirst) {
                        failFirst = () =>
                            callback({ success: false, error: "ERROR_CONNECTION_FAILURE" });
                        editStarted();
                    } else {
                        writes.push(data);
                        callback({ success: true });
                    }
                });
                manager.server = api;
                jest.spyOn(manager, "refreshCache").mockResolvedValue();
                if (failure === "sync") await manager.saveDraft("p1", "restored", "old");
                const first = api.commitProject("p1", "repo", "key", "A", "first", jest.fn());
                await Promise.race([
                    started,
                    first.then(() => {
                        throw new Error("Save settled before its first edit");
                    })
                ]);
                const second = api.commitProject("p1", "repo", "key", "B", "second", jest.fn());
                failFirst();
                await Promise.all([first, second]);
                expect(writes).toEqual(failure === "sync" ? ["restored", "A", "B"] : ["A", "B"]);
            }
        );

        test("orders a late fallback before a newer draft even when B fails", async () => {
            let release, entered;
            const pause = new Promise(resolve => {
                release = resolve;
            });
            const started = new Promise(resolve => {
                entered = resolve;
            });
            const order = manager.reserveSave();
            const a = manager.commitAfterPending(
                "p1",
                "repo",
                "key",
                async () => {
                    entered();
                    await pause;
                    await manager.saveDraft("p1", "A", "first", order);
                },
                order
            );
            await started;
            await manager.saveDraft("p1", "C", "newer");
            const writes = [];
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            const b = manager.commitAfterPending("p1", "repo", "key", () => false);
            release();
            await Promise.all([a, b]);
            expect(writes).toEqual(["A", "C"]);
        });

        test.each([false, true])(
            "a rejected fallback releases the queue after insertion: %s",
            async inserted => {
                storage.data.Projects.p1.GitRepoData.repoName = "repo";
                const api = Object.create(ServerInterface.prototype);
                api.Planet = { ProjectStorage: storage };
                api.offlineManager = manager;
                api.editProject = jest.fn((repo, key, data, message, callback) => {
                    callback(
                        api.editProject.mock.calls.length === 1
                            ? { success: false }
                            : { success: true }
                    );
                });
                manager.server = api;
                storage.addCommitDraft.mockImplementationOnce(async (id, draft) => {
                    if (inserted) storage.data.Projects[id].commitDrafts.push(draft);
                    throw new Error("storage unavailable");
                });
                jest.spyOn(manager, "refreshCache").mockResolvedValue();
                const firstResult = jest.fn();
                const secondResult = jest.fn();
                await Promise.all([
                    api.commitProject("p1", "repo", "key", "A", "first", firstResult),
                    api.commitProject("p1", "repo", "key", "B", "second", secondResult)
                ]);
                expect(firstResult).toHaveBeenCalledTimes(1);
                expect(firstResult).toHaveBeenCalledWith({
                    success: false,
                    offline: true,
                    error: "OFFLINE_DRAFT_SAVE_FAILED"
                });
                expect(secondResult).toHaveBeenCalledWith({ success: true });
                expect(storage.addCommitDraft).toHaveBeenCalledTimes(1);
                await expect(manager.syncPending("p1", "repo", "key")).resolves.toMatchObject({
                    success: true
                });
                expect(manager._projectOperations.size).toBe(0);
                expect(manager._draftOrders.size).toBe(0);
                expect(api.editProject.mock.calls.map(call => call[2])).toEqual(
                    inserted ? ["A", "A", "B"] : ["A", "B"]
                );
            }
        );

        test("retains request order in restored late fallback drafts", async () => {
            const order = manager.reserveSave();
            await manager.saveDraft("p1", "C", "newer");
            await manager.saveDraft("p1", "A", "older", order);
            manager._draftOrders.clear(); // A restored manager has only persisted timestamps.
            const writes = [];
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            await manager.syncPending("p1", "repo", "key");
            expect(writes).toEqual(["A", "C"]);
        });

        test("a newer online save waits for a draft that is still persisting", async () => {
            await manager.saveDraft("p1", "A", "older");
            let release, exposed;
            const pause = new Promise(resolve => {
                release = resolve;
            });
            const visible = new Promise(resolve => {
                exposed = resolve;
            });
            storage.addCommitDraft.mockImplementationOnce(async (id, draft) => {
                exposed();
                await pause;
                storage.data.Projects[id].commitDrafts.push(draft);
                return true;
            });
            const saving = manager.saveDraft("p1", "C", "newer");
            await visible;
            const writes = [];
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            const newer = manager.commitAfterPending("p1", "repo", "key", () => writes.push("D"));
            // Allow the project queue to run while the older draft is still invisible.
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(writes).toEqual([]);
            release();
            await Promise.all([saving, newer]);
            expect(writes).toEqual(["A", "C", "D"]);
            expect(manager._draftOrders.size).toBe(0);
        });

        test("syncs an earlier queued save's fallback before B while leaving newer drafts after B", async () => {
            const writes = [];
            let release, entered;
            const paused = new Promise(resolve => {
                release = resolve;
            });
            const started = new Promise(resolve => {
                entered = resolve;
            });
            const orderA = manager.reserveSave();
            const savingA = manager.commitAfterPending(
                "p1",
                "repo",
                "key",
                async () => {
                    entered();
                    await paused;
                    return manager.saveDraft("p1", "A", "older", orderA);
                },
                orderA
            );
            await started;
            const savingB = manager.commitAfterPending("p1", "repo", "key", () => writes.push("B"));
            await manager.saveDraft("p1", "C", "newer");
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            release();
            await Promise.all([savingA, savingB]);
            expect(writes).toEqual(["A", "B"]);
            await manager.syncPending("p1", "repo", "key");
            expect(writes).toEqual(["A", "B", "C"]);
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
                "sha-chords-1",
                expect.objectContaining({ outcome: "synced", attemptId: expect.any(String) })
            );
            expect(storage.updateDraftStatus).toHaveBeenCalledWith(
                "p1",
                "d2",
                "synced",
                "sha-drums-2",
                expect.objectContaining({ outcome: "synced", attemptId: expect.any(String) })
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

        test("concurrent syncs for one project upload its draft only once", async () => {
            await manager.saveDraft("p1", "A", "first");
            jest.spyOn(manager, "refreshCache").mockResolvedValue();
            server.editProject.mockImplementation((repo, key, data, message, callback) =>
                callback({ success: true })
            );
            const results = await Promise.all([
                manager.syncPending("p1"),
                manager.syncPending("p1")
            ]);
            expect(results).toEqual([
                { success: true, synced: 1 },
                { success: true, synced: 0 }
            ]);
            expect(server.editProject).toHaveBeenCalledTimes(1);
        });
    });

    describe("Automatic On-Reconnect Sync (_onOnline)", () => {
        test("includes an earlier queued offline save while leaving later requests after reconnect", async () => {
            await new Promise(resolve => setTimeout(resolve, 0)); // Finish the constructor's empty initial scan.
            await manager.saveDraft("p1", "A", "first");
            const writes = [];
            server.editProject.mockImplementation((repo, key, data, message, callback) => {
                writes.push(data);
                callback({ success: true });
            });
            let release, entered;
            const gate = new Promise(resolve => {
                release = resolve;
            });
            const started = new Promise(resolve => {
                entered = resolve;
            });
            jest.spyOn(manager, "refreshCache")
                .mockResolvedValue()
                .mockImplementationOnce(async () => {
                    entered();
                    await gate;
                });
            const first = manager.syncPending("p1", "repo", "key");
            await started;
            expect(storage.data.Projects.p1.commitDrafts[0].status).toBe("synced");
            expect(manager._pendingStatusWrites.size).toBe(0);
            manager._monitor.isOnline = false;
            const orderB = manager.reserveSave();
            const second = manager._queueProjectOperation("p1", () =>
                manager.saveDraft("p1", "B", "second", orderB)
            );
            manager._monitor.isOnline = true;
            const reconnect = manager._onOnline();
            const orderC = manager.reserveSave();
            const later = manager._queueProjectOperation("p1", () =>
                manager.saveDraft("p1", "C", "later", orderC)
            );
            release();
            await Promise.all([first, second, reconnect, later]);
            expect(writes).toEqual(["A", "B"]);
            expect(
                storage.data.Projects.p1.commitDrafts.map(draft => [draft.data, draft.status])
            ).toEqual([
                ["A", "synced"],
                ["B", "synced"],
                ["C", "pending"]
            ]);
            expect(postedMessages).toContainEqual({ type: "MB_SYNC_COMPLETE", synced: 1 });
        });

        test("reports completed progress even when reconnect loses connectivity before a later PUT", async () => {
            await new Promise(resolve => setTimeout(resolve, 0));
            await manager.saveDraft("p1", "A", "first");
            await manager.saveDraft("p1", "C", "later");
            let saves = 0;
            storage.save.mockImplementation(async () => {
                if (++saves === 2) manager._monitor.isOnline = false;
            });
            server.editProject.mockImplementation((repo, key, data, message, callback) =>
                callback({ success: true })
            );
            const replay = jest.spyOn(manager, "syncPending");
            await manager._onOnline();
            expect(await replay.mock.results[0].value).toMatchObject({ success: false, synced: 1 });
            expect(server.editProject).toHaveBeenCalledTimes(1);
            expect(storage.data.Projects.p1.commitDrafts.map(draft => draft.status)).toEqual([
                "synced",
                "pending"
            ]);
            expect(storage.data.Projects.p1.commitDrafts[1].reconcileBeforeRetry).toBeUndefined();
            expect(postedMessages).toContainEqual({ type: "MB_SYNC_COMPLETE", synced: 1 });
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
                {
                    id: "d1",
                    message: "Synced",
                    timestamp: 1000,
                    status: "synced",
                    repoName: "my-jazz-project-12345678"
                },
                { id: "d2", message: "Not yet", timestamp: 2000, status: "pending" },
                {
                    id: "d3",
                    message: "Synced",
                    timestamp: 1200,
                    status: "synced",
                    repoName: "former-repo",
                    data: "old snapshot"
                },
                {
                    id: "d4",
                    message: "Synced",
                    timestamp: 1500,
                    status: "synced",
                    data: "legacy snapshot"
                }
            ];
            server.getCommitHistory.mockImplementation((repo, cb) => {
                cb({ success: true, data: [{ sha: "s1", message: "Synced", date: "2026-08-01" }] });
            });

            await manager.refreshCache("p1", "my-jazz-project-12345678");

            expect(storage.data.Projects.p1.commitDrafts.map(d => d.id)).toEqual([
                "d2",
                "d3",
                "d4"
            ]);
        });

        test("refreshCache keeps synced drafts the cached history doesn't cover", async () => {
            storage.data.Projects.p1.commitDrafts = [1, 2, 3, 4, 5].map(i => ({
                id: `d${i}`,
                message: `Save ${i}`,
                timestamp: i * 1000,
                status: "synced",
                repoName: "my-jazz-project-12345678",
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

            expect(storage.setCachedCommits).toHaveBeenCalledWith(
                "p1",
                [
                    expect.objectContaining({ sha: "s5" }),
                    expect.objectContaining({ sha: "s4" }),
                    expect.objectContaining({ sha: "s3" })
                ],
                "my-jazz-project-12345678"
            );
        });
    });
});
