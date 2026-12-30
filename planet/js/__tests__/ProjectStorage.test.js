// Copyright (c) 2026 Music Blocks Contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.

global._ = jest.fn(str => str);
global.localStorage = {
    getItem: jest.fn(() => null),
    setItem: jest.fn()
};
global.localforage = null; // Will be mocked per-test

const { IDBFactory, IDBKeyRange } = require("fake-indexeddb");
const ProjectStorage = require("../ProjectStorage");

/**
 * Creates a mock localforage instance backed by a plain object.
 * This simulates IndexedDB-backed storage without real IndexedDB.
 */
function createMockLocalforage() {
    const store = {};
    return {
        _store: store,
        setItem: jest.fn(async (key, value) => {
            store[key] = value;
        }),
        getItem: jest.fn(async key => {
            return key in store ? store[key] : null;
        }),
        removeItem: jest.fn(async key => {
            delete store[key];
        })
    };
}

function createMockPlanet() {
    return {
        LocalPlanet: {
            updateProjects: jest.fn()
        }
    };
}

describe("ProjectStorage", () => {
    let storage;
    let mockLocalforage;
    let mockPlanet;

    beforeEach(() => {
        jest.useFakeTimers();
        Object.defineProperty(navigator, "locks", {
            configurable: true,
            value: { request: (name, run) => run() }
        });
        mockPlanet = createMockPlanet();
        mockLocalforage = createMockLocalforage();
        storage = new ProjectStorage(mockPlanet);
        // Directly assign LocalStorage to skip port() which reads real localStorage
        storage.LocalStorage = mockLocalforage;
    });

    afterEach(() => {
        storage.stopAutoSave();
        delete navigator.locks;
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe("constructor", () => {
        it("should initialize with correct default properties", () => {
            expect(storage.LocalStorageKey).toBe("ProjectData");
            expect(storage.BackupStorageKey).toBe("ProjectData_backup");
            expect(storage.data).toBeNull();
            expect(storage._saveInProgress).toBe(false);
            expect(storage._autoSaveInterval).toBeNull();
        });
    });

    describe("set() and get()", () => {
        it("should store and retrieve data", async () => {
            const testData = { Projects: { 1: { ProjectName: "Test" } } };
            await storage.set("testKey", testData);
            const result = await storage.get("testKey");
            expect(result).toEqual(testData);
        });

        it("should return null for non-existent key", async () => {
            const result = await storage.get("nonexistent");
            expect(result).toBeNull();
        });

        it("should return null for empty string value", async () => {
            mockLocalforage._store["emptyKey"] = "";
            const result = await storage.get("emptyKey");
            expect(result).toBeNull();
        });

        it("should return null and log error for invalid JSON", async () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation();
            mockLocalforage._store["badKey"] = "not-valid-json{{{";
            const result = await storage.get("badKey");
            expect(result).toBeNull();
            expect(consoleSpy).toHaveBeenCalled();
        });

        it("should throw if setItem fails to persist", async () => {
            mockLocalforage.setItem.mockImplementation(async () => {});
            mockLocalforage.getItem.mockImplementation(async () => null);

            await expect(storage.set("key", { foo: "bar" })).rejects.toThrow(
                "Failed to save project data"
            );
        });
    });

    describe("save()", () => {
        it("should save data under the primary key", async () => {
            storage.data = { Projects: {}, LikedProjects: {} };
            await storage.save();

            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved).toEqual(storage.data);
        });

        it("retains a renamed binding before confirmation across a reload", async () => {
            const pending = { repoName: "requested", attempted: true, status: "pending" };
            const binding = { repoName: "renamed", hashedKey: "owner" };
            await storage.set(storage.LocalStorageKey, {
                Projects: { p1: { pendingRepoCreation: pending } }
            });
            await storage.restore();
            await storage.savePendingRepoBinding(
                "p1",
                storage.data.Projects.p1.pendingRepoCreation,
                binding
            );
            await storage.restore();
            await expect(
                storage.preparePendingRepoCreation(
                    "p1",
                    storage.data.Projects.p1.pendingRepoCreation,
                    () => true
                )
            ).resolves.toMatchObject({ attempted: true, returnedBinding: binding });
        });

        it.each([false, true])(
            "preserves another tab's project save when settling a replay attempt: %s",
            async uncertain => {
                const older = { repoName: "original", hashedKey: "old-key" };
                const newer = { repoName: "replacement", hashedKey: "new-key" };
                const draft = { id: "draft", status: "pending" };
                await storage.set(storage.LocalStorageKey, {
                    Projects: {
                        song: { ProjectName: "Original", GitRepoData: older, commitDrafts: [draft] }
                    }
                });
                await storage.restore();
                const { attempt } = await storage.reserveDraftReplay(
                    "song",
                    draft.id,
                    "original",
                    "old-key",
                    {
                        id: "attempt",
                        timeout: 1000
                    }
                );
                const otherTab = new ProjectStorage(mockPlanet);
                otherTab.LocalStorage = mockLocalforage;
                await otherTab.restore();
                otherTab.data.Projects.song.ProjectName = "Renamed in another tab";
                await otherTab.addGitRepoData("song", newer.repoName, "", [], newer.hashedKey);

                await storage.settleDraftReplay("song", draft.id, attempt, uncertain);

                const saved = (await storage.get(storage.LocalStorageKey)).Projects.song;
                expect(saved).toMatchObject({
                    ProjectName: "Renamed in another tab",
                    GitRepoData: newer
                });
                const replayAttempt = uncertain ? { id: "attempt", until: 0 } : undefined;
                expect(saved.commitDrafts[0].replayAttempt).toEqual(replayAttempt);
                expect(storage.data.Projects.song.commitDrafts[0].replayAttempt).toEqual(
                    replayAttempt
                );
                expect(storage.data.Projects.song.GitRepoData).toMatchObject(newer);
                await storage.save();
                expect((await storage.get(storage.LocalStorageKey)).Projects.song).toMatchObject({
                    ProjectName: "Renamed in another tab",
                    GitRepoData: newer
                });

                await storage.renameProject("song", "Renamed here");
                expect((await storage.get(storage.LocalStorageKey)).Projects.song.ProjectName).toBe(
                    "Renamed here"
                );
            }
        );

        it("keeps an uncertain edit as a local project before releasing later drafts", async () => {
            const draft = {
                id: "held",
                status: "pending",
                data: [[0, "start"]],
                replayAttempt: { id: "attempt", until: 0 }
            };
            const later = { id: "later", status: "pending" };
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { ProjectName: "Song", commitDrafts: [draft, later] } }
            });
            await storage.restore();
            await expect(
                storage.keepUnconfirmedLocal("song", {
                    kind: "edit",
                    draftId: "held",
                    attemptId: "attempt"
                })
            ).resolves.toBe(true);
            const { song, ...copies } = (await storage.get(storage.LocalStorageKey)).Projects;
            expect(song.commitDrafts).toEqual([later]);
            expect(Object.values(copies)).toEqual([
                expect.objectContaining({
                    ProjectData: JSON.stringify(draft.data),
                    GitRepoData: null
                })
            ]);
        });

        it("honors an explicit rename back to the name this tab originally loaded", async () => {
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { ProjectName: "Original" } }
            });
            await storage.restore();
            const otherTab = new ProjectStorage(mockPlanet);
            otherTab.LocalStorage = mockLocalforage;
            await otherTab.restore();
            await otherTab.renameProject("song", "Remote");

            await storage.renameProject("song", "Original");

            expect((await storage.get(storage.LocalStorageKey)).Projects.song.ProjectName).toBe(
                "Original"
            );
        });

        it("does not overwrite a replacement binding after importing a confirmation read-only", async () => {
            const queued = { repoName: "queued" };
            const confirmed = { repoName: "queued", hashedKey: "confirmed-key" };
            const replacement = { repoName: "new", hashedKey: "new-key" };
            const held = {
                GitRepoData: { repoName: "held", hashedKey: "key" },
                commitDrafts: [
                    { id: "draft", status: "pending", replayAttempt: { id: "held", until: 0 } }
                ]
            };
            const write = song =>
                storage.set(storage.LocalStorageKey, { Projects: { song, held } });
            await write({
                GitRepoData: queued,
                pendingRepoCreation: { ...queued, status: "pending" }
            });
            await storage.restore();
            await write({ GitRepoData: confirmed, pendingRepoCreation: null });
            await expect(
                storage.reserveDraftReplay("held", "draft", "held", "key", {
                    id: "new-attempt",
                    timeout: 1000
                })
            ).resolves.toMatchObject({ started: false });
            expect(storage.data.Projects.song.GitRepoData).toEqual(confirmed);
            await write({ GitRepoData: replacement, pendingRepoCreation: null });

            await storage.save();

            expect((await storage.get(storage.LocalStorageKey)).Projects.song.GitRepoData).toEqual(
                replacement
            );
        });

        it("preserves the open workspace in a named local copy when another tab deletes it", async () => {
            await storage.set(storage.LocalStorageKey, {
                CurrentProject: "song",
                Projects: {
                    song: {
                        ProjectName: "Song",
                        ProjectData: "edited",
                        GitRepoData: { repoName: "tracked" }
                    }
                }
            });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, { Projects: {} });
            await storage.save();
            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved.Projects.song).toBeUndefined();
            expect(saved.Projects[saved.CurrentProject]).toMatchObject({
                ProjectName: "Song - Recovered copy",
                ProjectData: "edited",
                GitRepoData: null
            });
        });

        it("persists a recovered open workspace before returning an existing reservation", async () => {
            const held = {
                GitRepoData: { repoName: "repo", hashedKey: "key" },
                commitDrafts: [
                    { id: "draft", status: "pending", replayAttempt: { id: "active", until: 0 } }
                ]
            };
            await storage.set(storage.LocalStorageKey, {
                CurrentProject: "song",
                Projects: { song: { ProjectName: "Song", ProjectData: "work" }, held }
            });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, {
                Projects: { held, newer: { ProjectData: "another tab's project" } }
            });
            const showState = jest.fn();
            storage.Planet._postGitState = showState;
            await expect(
                storage.reserveDraftReplay("held", "draft", "repo", "key", {
                    id: "new",
                    timeout: 1000
                })
            ).resolves.toMatchObject({ started: false });
            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved.Projects[saved.CurrentProject]).toMatchObject({
                ProjectData: "work",
                RecoveredLocalCopy: true
            });
            expect(saved.Projects.newer.ProjectData).toBe("another tab's project");
            expect(showState).toHaveBeenCalledWith(saved.CurrentProject);
        });

        it("preserves an explicit save matching the old workspace after another tab edits it", async () => {
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { ProjectData: "original", DateLastModified: 1 } }
            });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { ProjectData: "other tab", DateLastModified: 2 } }
            });
            await storage.saveLocally("original", undefined, "song");
            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved.Projects.song).toMatchObject({
                ProjectData: "original",
                DateLastModified: Date.now()
            });
        });

        it("honors the persisted removal of an unchanged pending creation", async () => {
            const pending = { repoName: "queued", status: "pending", attempted: true };
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    p1: { pendingRepoCreation: pending, GitRepoData: { repoName: "queued" } }
                }
            });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, {
                Projects: { p1: { pendingRepoCreation: null, GitRepoData: null } }
            });
            await storage.save();
            expect(storage.data.Projects.p1).toMatchObject({
                pendingRepoCreation: null,
                GitRepoData: null
            });
        });

        it.each([false, true])(
            "honors remote creation recovery after importing an attempt, local edits: %s",
            async editedLocally => {
                const otherTab = new ProjectStorage(mockPlanet);
                otherTab.LocalStorage = mockLocalforage;
                const pending = { repoName: "queued", status: "pending", description: "Original" };
                await storage.set(storage.LocalStorageKey, {
                    Projects: {
                        p1: {
                            ProjectData: "song",
                            GitRepoData: { repoName: "queued" },
                            pendingRepoCreation: pending
                        },
                        p2: {
                            GitRepoData: { repoName: "repo", hashedKey: "key" },
                            commitDrafts: [
                                {
                                    id: "held",
                                    status: "pending",
                                    replayAttempt: { id: "active", until: 0 }
                                }
                            ]
                        }
                    }
                });
                await Promise.all([storage.restore(), otherTab.restore()]);
                await otherTab.preparePendingRepoCreation(
                    "p1",
                    otherTab.data.Projects.p1.pendingRepoCreation,
                    () => true
                );

                await expect(
                    storage.reserveDraftReplay("p2", "held", "repo", "key", {
                        id: "new-attempt",
                        timeout: 1000
                    })
                ).resolves.toMatchObject({ started: false });
                expect(storage.data.Projects.p1.pendingRepoCreation.attempted).toBe(true);
                if (editedLocally)
                    storage.data.Projects.p1.pendingRepoCreation.description = "Local edit";

                await expect(
                    otherTab.keepUnconfirmedLocal("p1", { kind: "create", repoName: "queued" })
                ).resolves.toBe(true);
                await storage.save();
                const saved = (await storage.get(storage.LocalStorageKey)).Projects.p1;
                if (editedLocally) expect(saved.pendingRepoCreation.description).toBe("Local edit");
                else expect(saved).toMatchObject({ pendingRepoCreation: null, GitRepoData: null });
            }
        );

        it("remembers drafts imported by a read-only reservation so they can be pruned", async () => {
            const binding = { repoName: "repo", hashedKey: "key" };
            const p1 = {
                GitRepoData: binding,
                commitDrafts: [
                    { id: "held", status: "pending", replayAttempt: { id: "active", until: 0 } }
                ]
            };
            const save = commitDrafts =>
                storage.set(storage.LocalStorageKey, { Projects: { p1, p2: { commitDrafts } } });
            await save([]);
            await storage.restore();
            storage.data.Projects.p2.commitDrafts.push({ id: "local", status: "pending" });
            await save([{ id: "imported", status: "pending" }]);
            await expect(
                storage.reserveDraftReplay("p1", "held", "repo", "key", {
                    id: "new-attempt",
                    timeout: 1000
                })
            ).resolves.toMatchObject({ started: false });
            await save([]);
            await storage.save();
            expect(storage.data.Projects.p2.commitDrafts).toEqual([
                { id: "local", status: "pending" }
            ]);
        });

        it.each([
            ["saved edits", "new remote data", null, "new remote data"],
            ["deletion", null, null, undefined],
            ["local edits", "new remote data", "local edit", "local edit"]
        ])(
            "preserves %s after a read-only import of a recovered project",
            async (scenario, remoteData, localData, expected) => {
                const project = {
                    GitRepoData: { repoName: "repo", hashedKey: "key" },
                    commitDrafts: [
                        { id: "held", status: "pending", replayAttempt: { id: "active", until: 0 } }
                    ]
                };
                const library = { Projects: { p1: project } };
                await storage.set(storage.LocalStorageKey, library);
                await storage.restore();
                library.Projects.copy = { RecoveredLocalCopy: true, ProjectData: "original data" };
                await storage.set(storage.LocalStorageKey, library);

                await expect(
                    storage.reserveDraftReplay("p1", "held", "repo", "key", {
                        id: "new-attempt",
                        timeout: 1000
                    })
                ).resolves.toMatchObject({ started: false });
                expect(storage.data.Projects.copy.ProjectData).toBe("original data");
                if (localData) storage.data.Projects.copy.ProjectData = localData;
                if (remoteData) library.Projects.copy.ProjectData = remoteData;
                else delete library.Projects.copy;
                await storage.set(storage.LocalStorageKey, library);
                await storage.save();

                const saved = await storage.get(storage.LocalStorageKey);
                if (expected === undefined) expect(saved.Projects.copy).toBeUndefined();
                else expect(saved.Projects.copy.ProjectData).toBe(expected);
            }
        );

        it.each(["edit", "create"])(
            "keeps the newer workspace when reserving a queued %s",
            async kind => {
                const pending = { repoName: "repo", status: "pending" };
                const project = {
                    ProjectData: "old workspace",
                    DateLastModified: 1,
                    GitRepoData: kind === "edit" ? { repoName: "repo", hashedKey: "key" } : null,
                    pendingRepoCreation: kind === "create" ? pending : null,
                    commitDrafts: [{ id: "draft", status: "pending" }]
                };
                const library = {
                    Projects: { p1: project, p2: { ProjectData: "old second song" } }
                };
                await storage.set(storage.LocalStorageKey, library);
                await storage.restore();
                project.ProjectData = "new workspace";
                project.DateLastModified = 2;
                library.Projects.p2.ProjectData = "new second song";
                await storage.set(storage.LocalStorageKey, library);

                if (kind === "edit") {
                    const until = Date.now() + 1000;
                    await expect(
                        storage.reserveDraftReplay("p1", "draft", "repo", "key", {
                            id: "attempt",
                            timeout: 1000
                        })
                    ).resolves.toEqual({ attempt: { id: "attempt", until }, started: true });
                } else {
                    await expect(
                        storage.preparePendingRepoCreation(
                            "p1",
                            storage.data.Projects.p1.pendingRepoCreation,
                            () => true
                        )
                    ).resolves.toMatchObject({ projectData: "new workspace" });
                }
                await storage.save();
                const saved = await storage.get(storage.LocalStorageKey);
                expect(saved.Projects.p1).toMatchObject({
                    ProjectData: "new workspace",
                    DateLastModified: 2
                });
                expect(saved.Projects.p2.ProjectData).toBe("new second song");
            }
        );

        it("leaves IndexedDB drafts queued during ordinary saves without Web Locks", async () => {
            jest.useRealTimers();
            delete navigator.locks;
            const originalIndexedDB = Object.getOwnPropertyDescriptor(global, "indexedDB");
            Object.defineProperty(global, "indexedDB", {
                configurable: true,
                value: new IDBFactory()
            });
            global.IDBKeyRange = IDBKeyRange;
            const clone = global.structuredClone;
            if (!clone) global.structuredClone = value => JSON.parse(JSON.stringify(value));
            try {
                const localforage = require("../../libs/localforage.min");
                const driver = localforage.createInstance({
                    name: "draft-replay-test",
                    storeName: "projects",
                    driver: localforage.INDEXEDDB
                });
                storage.LocalStorage = driver;
                const otherTab = new ProjectStorage(mockPlanet);
                otherTab.LocalStorage = driver;
                await storage.set(storage.LocalStorageKey, {
                    Projects: {
                        p1: {
                            GitRepoData: { repoName: "repo", hashedKey: "key" },
                            commitDrafts: [{ id: "draft", status: "pending" }]
                        }
                    }
                });
                await Promise.all([storage.restore(), otherTab.restore()]);
                const draft = { id: "draft", status: "pending" };
                otherTab.data.Projects.p1.ProjectData = "updated song";
                const attempt = { id: "attempt", timeout: 1000 };
                const results = await Promise.all([
                    storage.reserveDraftReplay("p1", "draft", "repo", "key", attempt),
                    otherTab.save()
                ]);
                expect(results[0]).toEqual({ error: "SYNC_UNAVAILABLE" });
                await expect(
                    otherTab.reserveDraftReplay("p1", "draft", "repo", "key", attempt)
                ).resolves.toEqual({ error: "SYNC_UNAVAILABLE" });
                const saved = await storage.get(storage.LocalStorageKey);
                expect(saved.Projects.p1.ProjectData).toBe("updated song");
                expect(saved.Projects.p1.commitDrafts[0]).toEqual(draft);
            } finally {
                if (originalIndexedDB)
                    Object.defineProperty(global, "indexedDB", originalIndexedDB);
                else delete global.indexedDB;
                delete global.IDBKeyRange;
                if (!clone) delete global.structuredClone;
            }
        });

        it("keeps an unconfirmed creation locally and rolls back if that write fails", async () => {
            const pending = { repoName: "queued", status: "pending", attempted: true };
            const project = {
                pendingRepoCreation: pending,
                GitRepoData: { repoName: "queued" },
                ProjectData: "song"
            };
            await storage.set(storage.LocalStorageKey, { Projects: { p1: project } });
            await storage.restore();
            const save = jest
                .spyOn(storage, "_commitToStorage")
                .mockRejectedValueOnce(new Error("Disk full"));
            const request = { kind: "create", repoName: "queued" };

            await expect(storage.keepUnconfirmedLocal("p1", request)).rejects.toThrow("Disk full");
            expect(storage.data.Projects.p1).toEqual(project);
            save.mockRestore();
            await expect(storage.keepUnconfirmedLocal("p1", request)).resolves.toBe(true);
            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved.Projects.p1).toEqual({
                ProjectData: "song",
                GitRepoData: null,
                pendingRepoCreation: null
            });
        });

        it("keeps a cleared creation reservation cleared when another tab saves", async () => {
            const pending = { repoName: "queued", status: "pending" };
            await storage.set(storage.LocalStorageKey, {
                Projects: { p1: { pendingRepoCreation: pending } }
            });
            await storage.restore();
            storage.data.Projects.p1.pendingRepoCreation.attempted = true;
            await storage.save();
            expect(
                (await storage.get(storage.LocalStorageKey)).Projects.p1.pendingRepoCreation
            ).toEqual(pending);
        });

        it("reports a missing project after merging a cross-tab deletion", async () => {
            await storage.set(storage.LocalStorageKey, { Projects: { p1: { commitDrafts: [] } } });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, { Projects: {} });
            await expect(storage.addCommitDraft("p1", { id: "draft" })).resolves.toBe(false);
            expect(storage.data.Projects.p1).toBeUndefined();
        });

        it("adopts a confirmed binding after only its verification read failed", async () => {
            const project = {
                pendingRepoCreation: { repoName: "queued", status: "pending", attempted: true },
                GitRepoData: { repoName: "queued" },
                ProjectData: "song"
            };
            await storage.set(storage.LocalStorageKey, { Projects: { p1: project } });
            await storage.restore();
            const pending = storage.data.Projects.p1.pendingRepoCreation;
            const binding = { repoName: "queued", hashedKey: "confirmed" };
            const set = storage.set.bind(storage);
            jest.spyOn(storage, "set").mockImplementation(async (key, value) => {
                await set(key, value);
                if (key === storage.LocalStorageKey) throw new Error("Read-back failed");
            });
            await expect(storage.confirmPendingRepoCreation("p1", pending, binding)).resolves.toBe(
                true
            );
            expect(storage.data.Projects.p1.pendingRepoCreation).toBeNull();
            expect(storage.data.Projects.p1.GitRepoData).toEqual(binding);
        });

        it("preserves confirmation and the recovered workspace after verification fails", async () => {
            const queued = {
                pendingRepoCreation: { repoName: "queued", status: "pending", attempted: true },
                GitRepoData: { repoName: "queued" }
            };
            await storage.set(storage.LocalStorageKey, {
                CurrentProject: "open",
                Projects: { open: { ProjectData: "open workspace" }, queued }
            });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, { Projects: { queued } });
            const put = storage.set.bind(storage);
            jest.spyOn(storage, "set").mockImplementation(async (key, value, verify = true) => {
                await put(key, value, verify);
                if (key === storage.LocalStorageKey && verify) throw new Error("Read-back failed");
            });
            const binding = { repoName: "queued", hashedKey: "confirmed" };

            await expect(
                storage.confirmPendingRepoCreation(
                    "queued",
                    storage.data.Projects.queued.pendingRepoCreation,
                    binding
                )
            ).resolves.toBe(true);

            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved.Projects.queued).toMatchObject({
                GitRepoData: binding,
                pendingRepoCreation: null
            });
            expect(saved.Projects[saved.CurrentProject]).toMatchObject({
                ProjectData: "open workspace",
                RecoveredLocalCopy: true
            });
        });

        it("should create a backup before overwriting primary", async () => {
            // First save: sets primary, no backup yet (no existing data)
            storage.data = { Projects: { 1: { ProjectName: "Original" } } };
            await storage.save();

            // Second save: should backup the first version before overwriting
            storage.data = { Projects: { 1: { ProjectName: "Updated" } } };
            await storage.save();

            const backup = await storage.get(storage.BackupStorageKey);
            expect(backup).toEqual({ Projects: { 1: { ProjectName: "Original" } } });

            const primary = await storage.get(storage.LocalStorageKey);
            expect(primary).toEqual({ Projects: { 1: { ProjectName: "Updated" } } });
        });

        it("should reject and log when the write fails", async () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation();
            storage.data = { Projects: {} };
            mockLocalforage.setItem.mockRejectedValueOnce(new Error("Disk full"));

            await expect(storage.save()).rejects.toThrow("Disk full");
            expect(consoleSpy).toHaveBeenCalledWith(
                "[ProjectStorage] Save failed:",
                expect.any(Error)
            );
        });

        it("should not advance TimeLastSaved when the write fails", async () => {
            jest.spyOn(console, "error").mockImplementation();
            storage.data = { Projects: {} };
            mockLocalforage.setItem.mockRejectedValueOnce(new Error("Disk full"));

            await storage.save().catch(() => {});
            expect(storage.TimeLastSaved).toBe(-1);
        });

        it("should keep accepting saves after a failed save", async () => {
            jest.spyOn(console, "error").mockImplementation();
            storage.data = { Projects: { 1: { ProjectName: "First" } } };
            mockLocalforage.setItem.mockRejectedValueOnce(new Error("Disk full"));

            await storage.save().catch(() => {});

            storage.data = { Projects: { 1: { ProjectName: "Second" } } };
            await storage.save();

            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved).toEqual({ Projects: { 1: { ProjectName: "Second" } } });
        });

        it("should queue concurrent saves instead of dropping them", async () => {
            storage.data = { Projects: { 1: { ProjectName: "First" } } };

            let releaseFirstSave;
            let blockFirstRead = true;
            const originalGet = storage.get.bind(storage);

            jest.spyOn(storage, "get").mockImplementation(async key => {
                if (key === storage.LocalStorageKey && blockFirstRead) {
                    blockFirstRead = false;
                    await new Promise(resolve => {
                        releaseFirstSave = resolve;
                    });
                }

                return originalGet(key);
            });

            const firstSave = storage.save();
            await Promise.resolve();

            storage.data = { Projects: { 1: { ProjectName: "Second" } } };
            const secondSave = storage.save();

            let secondSaveResolved = false;
            secondSave.then(() => {
                secondSaveResolved = true;
            });

            await Promise.resolve();
            expect(secondSaveResolved).toBe(false);

            await Promise.resolve();
            releaseFirstSave();
            await Promise.all([firstSave, secondSave]);

            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved).toEqual({ Projects: { 1: { ProjectName: "Second" } } });
        });

        it("should update TimeLastSaved on successful save", async () => {
            storage.data = { Projects: {} };
            expect(storage.TimeLastSaved).toBe(-1);
            await storage.save();
            expect(storage.TimeLastSaved).toBeGreaterThan(0);
        });
    });

    describe("restore()", () => {
        it("should restore data from primary storage", async () => {
            const projectData = {
                Projects: { 123: { ProjectName: "My Song" } },
                LikedProjects: {},
                ReportedProjects: {}
            };
            await storage.set(storage.LocalStorageKey, projectData);

            await storage.restore();
            expect(storage.data).toEqual(projectData);
        });

        it("should set data to null when primary is empty", async () => {
            await storage.restore();
            expect(storage.data).toBeNull();
        });

        it("should restore from backup when primary is corrupted", async () => {
            const consoleSpy = jest.spyOn(console, "warn").mockImplementation();
            jest.spyOn(console, "error").mockImplementation();

            const backupData = {
                Projects: { 456: { ProjectName: "Backed Up Song" } }
            };

            // Put valid backup data
            await storage.set(storage.BackupStorageKey, backupData);
            // Put corrupted primary data (raw invalid JSON string)
            mockLocalforage._store[storage.LocalStorageKey] = "corrupted{{{data";

            await storage.restore();

            expect(storage.data).toEqual(backupData);
            expect(consoleSpy).toHaveBeenCalledWith(
                "[ProjectStorage] Restored from backup successfully."
            );
        });

        it("should set data to null when both primary and backup are corrupted", async () => {
            jest.spyOn(console, "error").mockImplementation();

            // Both corrupted
            mockLocalforage._store[storage.LocalStorageKey] = "bad{{{";
            mockLocalforage._store[storage.BackupStorageKey] = "also-bad{{{";

            await storage.restore();
            expect(storage.data).toBeNull();
        });

        it("should set data to null when primary is missing and backup is missing", async () => {
            await storage.restore();
            expect(storage.data).toBeNull();
        });

        it("should re-persist recovered backup data as primary", async () => {
            jest.spyOn(console, "warn").mockImplementation();
            jest.spyOn(console, "error").mockImplementation();

            const backupData = { Projects: { 789: { ProjectName: "Recovered" } } };
            await storage.set(storage.BackupStorageKey, backupData);
            mockLocalforage._store[storage.LocalStorageKey] = "corrupt!!!";

            await storage.restore();

            // Primary should now be restored from backup
            const primaryAfterRestore = await storage.get(storage.LocalStorageKey);
            expect(primaryAfterRestore).toEqual(backupData);
        });
    });

    describe("port()", () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it("should port legacy localStorage data when not already ported", async () => {
            jest.spyOn(Storage.prototype, "getItem").mockReturnValueOnce(
                JSON.stringify({ Projects: { legacy: { ProjectName: "Old Project" } } })
            );

            await storage.port();

            const ported = await storage.get(storage.LocalStorageKey);
            expect(ported).toEqual(
                JSON.stringify({ Projects: { legacy: { ProjectName: "Old Project" } } })
            );

            const version = await storage.get(storage.VersionKey);
            expect(version).toBe(storage.Version);
        });

        it("should keep saved projects when the version key is missing", async () => {
            const savedProjects = { Projects: { saved: { ProjectName: "Saved Project" } } };
            await storage.set(storage.LocalStorageKey, savedProjects);
            const setSpy = jest.spyOn(storage, "set");

            await storage.port();

            expect(await storage.get(storage.LocalStorageKey)).toEqual(savedProjects);
            expect(setSpy).not.toHaveBeenCalledWith(storage.LocalStorageKey, expect.anything());
            expect(await storage.get(storage.VersionKey)).toBe(storage.Version);
        });

        it("should keep IndexedDB projects over older localStorage data", async () => {
            const savedProjects = { Projects: { saved: { ProjectName: "Saved Project" } } };
            await storage.set(storage.LocalStorageKey, savedProjects);
            jest.spyOn(Storage.prototype, "getItem").mockReturnValueOnce(
                JSON.stringify({ Projects: { legacy: { ProjectName: "Old Project" } } })
            );

            await storage.port();

            expect(await storage.get(storage.LocalStorageKey)).toEqual(savedProjects);
        });

        it("should not re-port if already at current version", async () => {
            await storage.set(storage.VersionKey, storage.Version);
            const setSpy = jest.spyOn(storage, "set");

            await storage.port();

            expect(setSpy).not.toHaveBeenCalledWith(storage.LocalStorageKey, expect.anything());
        });

        it("should not throw when localStorage.getItem throws (restricted environment)", async () => {
            const consoleSpy = jest.spyOn(console, "debug").mockImplementation();
            jest.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => {
                throw new Error("SecurityError: localStorage is disabled");
            });

            await expect(storage.port()).resolves.not.toThrow();

            expect(consoleSpy).toHaveBeenCalledWith(
                "localStorage unavailable during port(); skipping legacy read.",
                expect.any(Error)
            );
        });

        it("should still set version key after a guarded localStorage failure", async () => {
            jest.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => {
                throw new Error("SecurityError: localStorage is disabled");
            });

            await storage.port();

            const version = await storage.get(storage.VersionKey);
            expect(version).toBe(storage.Version);
        });

        it("should not crash init() when localStorage is unavailable throughout startup", async () => {
            global.localforage = mockLocalforage; // init() reassigns this.LocalStorage from the global
            Storage.prototype.getItem = jest.fn(() => {
                throw new Error("SecurityError: localStorage is disabled");
            });
            jest.spyOn(console, "debug").mockImplementation();

            try {
                await expect(storage.init()).resolves.not.toThrow();
                expect(storage.data).not.toBeNull();
            } finally {
                global.localforage = null;
            }
        });
    });

    describe("initialiseStorage()", () => {
        it("should initialize empty data structure on first run", async () => {
            storage.data = null;
            await storage.initialiseStorage();

            expect(storage.data.Projects).toEqual({});
            expect(storage.data.LikedProjects).toEqual({});
            expect(storage.data.ReportedProjects).toEqual({});
            expect(storage.data.DefaultCreatorName).toBe("anonymous");
        });

        it("should preserve existing projects when data already exists", async () => {
            storage.data = {
                Projects: { 100: { ProjectName: "Keep This" } },
                LikedProjects: { 200: true },
                ReportedProjects: {},
                DefaultCreatorName: "TestUser"
            };
            await storage.initialiseStorage();

            expect(storage.data.Projects["100"].ProjectName).toBe("Keep This");
            expect(storage.data.LikedProjects["200"]).toBe(true);
            expect(storage.data.DefaultCreatorName).toBe("TestUser");
        });

        it("should NOT call save() when data was null (prevents overwriting backup)", async () => {
            storage.data = null;
            const saveSpy = jest.spyOn(storage, "save");
            await storage.initialiseStorage();

            expect(saveSpy).not.toHaveBeenCalled();
        });

        it("should call save() when data was already present", async () => {
            storage.data = { Projects: {} };
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.initialiseStorage();

            expect(saveSpy).toHaveBeenCalled();
        });

        it("should fire dataLoaded promise", async () => {
            storage.data = null;
            let loaded = false;
            storage.dataLoaded.then(() => {
                loaded = true;
            });

            await storage.initialiseStorage();
            // Allow microtasks to flush
            await Promise.resolve();

            expect(loaded).toBe(true);
        });
    });

    describe("auto-save", () => {
        it("should not start auto-save in init (auto-save lives in activity.js)", async () => {
            // Mock port() to avoid real localStorage access
            storage.port = jest.fn();
            storage.restore = jest.fn();
            storage.initialiseStorage = jest.fn();

            await storage.init();
            expect(storage._autoSaveInterval).toBeNull();
        });

        it("should auto-save periodically", async () => {
            storage.data = { Projects: {} };
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();

            storage.startAutoSave(1000);

            jest.advanceTimersByTime(3000);
            // Allow async callbacks to execute
            await Promise.resolve();

            expect(saveSpy).toHaveBeenCalled();
        });

        it("should stop auto-save when stopAutoSave is called", () => {
            storage.startAutoSave(1000);
            expect(storage._autoSaveInterval).not.toBeNull();

            storage.stopAutoSave();
            expect(storage._autoSaveInterval).toBeNull();
        });

        it("should not auto-save when data is null", async () => {
            storage.data = null;
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();

            storage.startAutoSave(1000);
            jest.advanceTimersByTime(2000);
            await Promise.resolve();

            expect(saveSpy).not.toHaveBeenCalled();
        });

        it("should not crash if auto-save throws", async () => {
            jest.spyOn(console, "error").mockImplementation();
            storage.data = { Projects: {} };

            // Override save to track calls and simulate failure
            let saveCalled = false;
            storage.save = jest.fn(async () => {
                saveCalled = true;
                throw new Error("auto-save error");
            });

            storage.startAutoSave(1000);
            jest.advanceTimersByTime(1500);

            // Flush microtask queue
            await Promise.resolve();
            await Promise.resolve();

            expect(saveCalled).toBe(true);
            // The key assertion: no unhandled rejection, test completes normally
        });
    });

    describe("saveLocally()", () => {
        beforeEach(async () => {
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Test Project",
                        ProjectData: "old-data",
                        ProjectImage: "old-image",
                        PublishedData: null,
                        DateLastModified: 0
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };
        });

        it("should update project data and image", async () => {
            await storage.saveLocally("new-data", "new-image");
            expect(storage.data.Projects["proj1"].ProjectData).toBe("new-data");
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("new-image");
        });

        it("should update DateLastModified", async () => {
            const before = Date.now();
            await storage.saveLocally("data", "img");
            expect(storage.data.Projects["proj1"].DateLastModified).toBeGreaterThanOrEqual(before);
        });

        it("should save to the requested project after the current project changes", async () => {
            storage.data.Projects.proj2 = {
                ProjectName: "New Project",
                ProjectData: "new-project-data",
                ProjectImage: "new-project-image",
                PublishedData: null,
                DateLastModified: 0
            };
            storage.data.CurrentProject = "proj2";

            await storage.saveLocally("updated-old-data", "updated-old-image", "proj1");

            expect(storage.data.Projects.proj1.ProjectData).toBe("updated-old-data");
            expect(storage.data.Projects.proj1.ProjectImage).toBe("updated-old-image");
            expect(storage.data.Projects.proj2.ProjectData).toBe("new-project-data");
            expect(storage.data.Projects.proj2.ProjectImage).toBe("new-project-image");
        });

        it("should create a new project if CurrentProject is undefined", async () => {
            storage.data.CurrentProject = undefined;
            const initSpy = jest.spyOn(storage, "initialiseNewProject").mockResolvedValue();
            await storage.saveLocally("data", "img");
            expect(initSpy).toHaveBeenCalled();
        });

        it("should preserve ProjectData when data is undefined", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Song 1",
                        ProjectData: "original-data",
                        ProjectImage: "old-thumb",
                        DateLastModified: 1000
                    }
                }
            };

            await storage.saveLocally(undefined, "new-thumb", "proj1");

            expect(storage.data.Projects["proj1"].ProjectData).toBe("original-data");
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("new-thumb");
        });
    });

    describe("saveThumbnail", () => {
        it("should update ProjectImage without modifying ProjectData", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Song 1",
                        ProjectData: "original-data",
                        ProjectImage: "old-thumb",
                        DateLastModified: 1000
                    }
                }
            };

            await storage.saveThumbnail("new-thumb", "proj1");

            expect(storage.data.Projects["proj1"].ProjectData).toBe("original-data");
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("new-thumb");
        });

        it("should update explicit projectId without modifying CurrentProject", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj2",
                Projects: {
                    proj1: {
                        ProjectName: "Song 1",
                        ProjectData: "data-1",
                        ProjectImage: "img-1",
                        DateLastModified: 1000
                    },
                    proj2: {
                        ProjectName: "Song 2",
                        ProjectData: "data-2",
                        ProjectImage: "img-2",
                        DateLastModified: 2000
                    }
                }
            };

            await storage.saveThumbnail("updated-thumb-1", "proj1");

            expect(storage.data.CurrentProject).toBe("proj2");
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("updated-thumb-1");
            expect(storage.data.Projects["proj1"].ProjectData).toBe("data-1");
            expect(storage.data.Projects["proj2"].ProjectImage).toBe("img-2");
            expect(storage.data.Projects["proj2"].ProjectData).toBe("data-2");
        });

        it("should ignore non-existent or deleted project without creating phantom project", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            const initSpy = jest.spyOn(storage, "initialiseNewProject");
            storage.data = {
                CurrentProject: "proj2",
                Projects: {
                    proj2: {
                        ProjectName: "Song 2",
                        ProjectData: "data-2",
                        ProjectImage: "img-2",
                        DateLastModified: 2000
                    }
                }
            };

            await storage.saveThumbnail("orphan-thumb", "deleted-proj-1");

            expect(initSpy).not.toHaveBeenCalled();
            expect(storage.data.Projects["deleted-proj-1"]).toBeUndefined();
            expect(Object.keys(storage.data.Projects)).toEqual(["proj2"]);
            expect(storage.data.Projects["proj2"].ProjectImage).toBe("img-2");
        });

        it("should ignore thumbnail save with undefined project ID without modifying CurrentProject image or timestamp", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Active Song",
                        ProjectData: "data-1",
                        ProjectImage: "img-1-original",
                        DateLastModified: 1000
                    }
                }
            };

            await storage.saveThumbnail("stray-thumb", undefined);

            expect(saveSpy).not.toHaveBeenCalled();
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("img-1-original");
            expect(storage.data.Projects["proj1"].DateLastModified).toBe(1000);
            expect(storage.data.CurrentProject).toBe("proj1");
        });

        it("older saveThumbnail resolving after newer saveLocally does not overwrite newer ProjectData", async () => {
            const persistedStorage = {};
            storage.LocalStorage = {
                setItem: jest.fn(async (key, val) => {
                    persistedStorage[key] = val;
                }),
                getItem: jest.fn(async key => persistedStorage[key] || null)
            };

            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Song 1",
                        ProjectData: "snapshot-A",
                        ProjectImage: "img-fallback",
                        DateLastModified: 1000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.save();

            // 1. Save newer snapshot B
            await storage.saveLocally("snapshot-B", "img-fallback-B", "proj1");
            expect(storage.data.Projects["proj1"].ProjectData).toBe("snapshot-B");

            // 2. Resolve older deferred thumbnail callback for proj1
            await storage.saveThumbnail("thumbnail-A", "proj1");

            // 3. Inspect both in-memory and persisted data
            expect(storage.data.Projects["proj1"].ProjectData).toBe("snapshot-B");
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("thumbnail-A");

            const persisted = JSON.parse(persistedStorage[storage.LocalStorageKey]);
            expect(persisted.Projects["proj1"].ProjectData).toBe("snapshot-B");
            expect(persisted.Projects["proj1"].ProjectImage).toBe("thumbnail-A");
        });

        it("delayed saveThumbnail for proj1 while user is on proj2 does not corrupt either project", async () => {
            const persistedStorage = {};
            storage.LocalStorage = {
                setItem: jest.fn(async (key, val) => {
                    persistedStorage[key] = val;
                }),
                getItem: jest.fn(async key => persistedStorage[key] || null)
            };

            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Song 1",
                        ProjectData: "data-proj1",
                        ProjectImage: "img-proj1-old",
                        DateLastModified: 1000
                    },
                    proj2: {
                        ProjectName: "Song 2",
                        ProjectData: "data-proj2",
                        ProjectImage: "img-proj2",
                        DateLastModified: 2000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.save();

            // User switches to proj2
            storage.data.CurrentProject = "proj2";

            // Delayed thumbnail callback arrives for proj1
            await storage.saveThumbnail("thumbnail-proj1-new", "proj1");

            // Verify proj1 updated its thumbnail, retained its data
            expect(storage.data.Projects["proj1"].ProjectData).toBe("data-proj1");
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("thumbnail-proj1-new");

            // Verify proj2 is completely untouched
            expect(storage.data.CurrentProject).toBe("proj2");
            expect(storage.data.Projects["proj2"].ProjectData).toBe("data-proj2");
            expect(storage.data.Projects["proj2"].ProjectImage).toBe("img-proj2");

            const persisted = JSON.parse(persistedStorage[storage.LocalStorageKey]);
            expect(persisted.Projects["proj1"].ProjectData).toBe("data-proj1");
            expect(persisted.Projects["proj1"].ProjectImage).toBe("thumbnail-proj1-new");
            expect(persisted.Projects["proj2"].ProjectData).toBe("data-proj2");
            expect(persisted.Projects["proj2"].ProjectImage).toBe("img-proj2");
        });

        it("Check A: resolving older saveThumbnail must not alter DateLastModified or corrupt replacement project selection", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj3",
                Projects: {
                    proj1: {
                        ProjectName: "Older Song",
                        ProjectData: "data-1",
                        ProjectImage: "img-1-fallback",
                        DateLastModified: 1000
                    },
                    proj2: {
                        ProjectName: "Middle Song",
                        ProjectData: "data-2",
                        ProjectImage: "img-2",
                        DateLastModified: 2000
                    },
                    proj3: {
                        ProjectName: "Active Song",
                        ProjectData: "data-3",
                        ProjectImage: "img-3",
                        DateLastModified: 3000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            // 1. proj1 (1000), proj2 (2000), proj3 (3000, active)
            // 2. Start a thumbnail operation for older proj1 (deferred)
            // 3. Complete a newer project save (done for proj3 at 3000)
            // 4. Resolve the older thumbnail operation for proj1 at a later timestamp
            const nowSpy = jest.spyOn(Date, "now").mockReturnValue(5000);
            await storage.saveThumbnail("img-1-rendered", "proj1");
            nowSpy.mockRestore();

            // DateLastModified for proj1 MUST remain 1000 (thumbnail rendering is not content modification)
            expect(storage.data.Projects["proj1"].DateLastModified).toBe(1000);
            expect(storage.data.Projects["proj1"].ProjectImage).toBe("img-1-rendered");

            // 5. Delete active project (proj3) and inspect which replacement is selected
            await storage.deleteProject("proj3");

            // proj2 was modified at 2000, whereas proj1 was modified at 1000.
            // Next project selected MUST be proj2, NOT proj1!
            expect(storage.getCurrentProjectID()).toBe("proj2");
            expect(storage.data.Projects["proj3"]).toBeUndefined();
        });
    });

    describe("Regression Tests: BUG-10 Thumbnail Identity, Ownership and Preservation (Tests 1 - 11)", () => {
        beforeEach(() => {
            storage.data = {
                CurrentProject: "projA",
                Projects: {
                    projA: {
                        ProjectName: "Project A",
                        ProjectData: "data-A",
                        ProjectImage: "thumbnail-A",
                        PublishedData: null,
                        DateLastModified: 1000
                    },
                    projB: {
                        ProjectName: "Project B",
                        ProjectData: "data-B",
                        ProjectImage: "thumbnail-B",
                        PublishedData: null,
                        DateLastModified: 2000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };
        });

        // Test 1 — Preserve thumbnail when image is undefined
        it("Test 1 — Preserve thumbnail when image is undefined: existing thumbnail + saveLocally(data, undefined, projectId) must preserve the thumbnail", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();

            // Explicit target with undefined image
            await storage.saveLocally("updated-data-A", undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectData).toBe("updated-data-A");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            // CurrentProject save with undefined image
            storage.data.CurrentProject = "projA";
            await storage.saveLocally("another-update-A", undefined);
            expect(storage.data.Projects["projA"].ProjectData).toBe("another-update-A");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");
        });

        // Test 2 — Missing SVG
        it("Test 2 — Missing SVG: saveLocally with missing image data preserves existing thumbnail instead of erasing it", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();

            // When no new SVG/image is available during auto-save or workspace edit
            await storage.saveLocally("new-blocks-no-art", undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            await storage.saveThumbnail(undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            // Empty string or whitespace preserves existing thumbnail without saving
            await storage.saveLocally("new-blocks-empty-thumb", "", "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            saveSpy.mockClear();
            await storage.saveThumbnail("", "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");
            expect(saveSpy).not.toHaveBeenCalled();

            await storage.saveThumbnail("   ", "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");
            expect(saveSpy).not.toHaveBeenCalled();
        });

        // Test 3 — Valid thumbnail replacement
        it("Test 3 — Valid thumbnail replacement: a valid newly generated thumbnail replaces the previous thumbnail", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();

            await storage.saveThumbnail("new-thumbnail-A", "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("new-thumbnail-A");
            expect(storage.data.Projects["projA"].ProjectData).toBe("data-A");
            expect(storage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");

            await storage.saveLocally("data-A-v2", "replacement-thumb-A", "projA");
            expect(storage.data.Projects["projA"].ProjectData).toBe("data-A-v2");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("replacement-thumb-A");
            expect(storage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");
        });

        // Test 4 — Explicit clearing
        it("Test 4 — Explicit clearing: intentional clearing via null works without making missing-image saves destructive", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();

            // undefined must preserve thumbnail
            await storage.saveLocally("data-preserved", undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            // explicit null must clear thumbnail
            await storage.saveLocally("data-cleared", null, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBeNull();

            // explicit null via saveThumbnail must clear thumbnail
            await storage.saveThumbnail(null, "projB");
            expect(storage.data.Projects["projB"].ProjectImage).toBeNull();

            // explicit null without explicit projectId clears CurrentProject thumbnail
            storage.data.CurrentProject = "projA";
            storage.data.Projects["projA"].ProjectImage = "persisted-thumb";
            await storage.saveLocally("data-cleared-current", null);
            expect(storage.data.Projects["projA"].ProjectImage).toBeNull();
        });

        // Test 5 — Two-project isolation
        it("Test 5 — Two-project isolation: create projects A and B with different thumbnails; edit and save A; verify B remains unchanged", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();

            await storage.saveLocally("modified-data-A", "modified-thumb-A", "projA");

            expect(storage.data.Projects["projA"].ProjectData).toBe("modified-data-A");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("modified-thumb-A");
            expect(storage.data.Projects["projB"].ProjectData).toBe("data-B");
            expect(storage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");
        });

        // Test 6 — Project switch during pending thumbnail generation
        it("Test 6 — Project switch during pending thumbnail generation: start save for A, switch current project to B, resolve A; verify A is updated and B untouched", async () => {
            let resolveStorageSave;
            jest.spyOn(storage, "save").mockImplementation(
                () =>
                    new Promise(resolve => {
                        resolveStorageSave = resolve;
                    })
            );

            // Start saving Project A
            const savePromise = storage.saveLocally("async-data-A", "async-thumb-A", "projA");

            // User switches to Project B before async save finishes
            storage.data.CurrentProject = "projB";

            // Complete save operation
            resolveStorageSave();
            await savePromise;

            // Verify Project A received updates and Project B was completely untouched
            expect(storage.data.Projects["projA"].ProjectData).toBe("async-data-A");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("async-thumb-A");
            expect(storage.data.Projects["projB"].ProjectData).toBe("data-B");
            expect(storage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");
            expect(storage.data.CurrentProject).toBe("projB");
        });

        // Test 7 — Sequential thumbnail operations with reverse settlement
        it("Test 7 — Sequential thumbnail operations: start two thumbnail operations on projA; verify in-memory update order and that latest thumbnail is preserved even under reverse persistence settlement", async () => {
            const saveOrder = [];
            let resolveSave1, resolveSave2;
            const save1Promise = new Promise(resolve => {
                resolveSave1 = resolve;
            });
            const save2Promise = new Promise(resolve => {
                resolveSave2 = resolve;
            });

            let saveCount = 0;
            jest.spyOn(storage, "save").mockImplementation(() => {
                saveCount++;
                saveOrder.push(storage.data.Projects["projA"].ProjectImage);
                if (saveCount === 1) return save1Promise;
                return save2Promise;
            });

            // Start Op 1 (early thumbnail) and Op 2 (late thumbnail) sequentially
            const op1 = storage.saveThumbnail("thumb-early", "projA");
            const op2 = storage.saveThumbnail("thumb-late", "projA");

            // Deliberately resolve the second persistence promise before the first
            resolveSave2();
            await op2;
            resolveSave1();
            await op1;

            // In-memory data updates occurred in invocation order
            expect(saveOrder).toEqual(["thumb-early", "thumb-late"]);
            // Invariant: latest thumbnail remains persisted without getting clobbered
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumb-late");
            expect(storage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");
        });

        // Test 8 — Reload persistence
        it("Test 8 — Reload persistence: save both projects, reload/restore storage layer, and verify both project-thumbnail associations remain correct", async () => {
            // Persist the two projects
            await storage.save();

            // Verify storage has written to mockLocalforage
            const rawStored = mockLocalforage._store[storage.LocalStorageKey];
            expect(rawStored).toBeDefined();

            // Create a completely new ProjectStorage instance and restore/initialize it
            const reloadedStorage = new ProjectStorage(storage.Planet);
            reloadedStorage.LocalStorage = mockLocalforage;
            await reloadedStorage.restore();
            await reloadedStorage.initialiseStorage();

            // Verify both project associations are intact after storage reload
            expect(reloadedStorage.data.Projects["projA"].ProjectName).toBe("Project A");
            expect(reloadedStorage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");
            expect(reloadedStorage.data.Projects["projB"].ProjectName).toBe("Project B");
            expect(reloadedStorage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");
        });

        // Test 9 — Repeated editing
        it("Test 9 — Repeated editing: edit and save the same project multiple times; verify thumbnail remains stable unless intentionally replaced", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();

            // Multiple edits without generating new artwork
            await storage.saveLocally("edit-v1", undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            await storage.saveLocally("edit-v2", undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            await storage.saveLocally("edit-v3", undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");

            // Valid replacement
            await storage.saveLocally("edit-v4", "new-thumb-A", "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("new-thumb-A");

            // Subsequent edit preserves the new thumbnail
            await storage.saveLocally("edit-v5", undefined, "projA");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("new-thumb-A");
        });

        // Test 10 — Deleted project
        it("Test 10 — Deleted project: delete project while thumbnail operation is pending; verify callback cannot recreate deleted project", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();

            // Delete project A
            delete storage.data.Projects["projA"];

            // Delayed thumbnail callback arrives targeting deleted project A
            await storage.saveThumbnail("stale-thumb-A", "projA");
            await storage.saveLocally("stale-data-A", "stale-thumb-A", "projA");

            // Project A must NOT be recreated
            expect(storage.data.Projects["projA"]).toBeUndefined();
            expect(storage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");
        });

        // Test 11 — Same workspace content
        it("Test 11 — Same workspace content: two projects with identical workspace content retain independent thumbnail identities", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();

            const sharedWorkspaceContent = JSON.stringify({ blocks: ["do", "note", "440"] });

            // Both projects have identical block data
            storage.data.Projects["projA"].ProjectData = sharedWorkspaceContent;
            storage.data.Projects["projB"].ProjectData = sharedWorkspaceContent;

            // Save project A
            await storage.saveLocally(sharedWorkspaceContent, undefined, "projA");

            // Verify project identities and thumbnails remain completely independent
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");
            expect(storage.data.Projects["projB"].ProjectImage).toBe("thumbnail-B");

            // Update thumbnail for project B only
            await storage.saveThumbnail("custom-turtle-B", "projB");
            expect(storage.data.Projects["projA"].ProjectImage).toBe("thumbnail-A");
            expect(storage.data.Projects["projB"].ProjectImage).toBe("custom-turtle-B");
        });
    });

    describe("project CRUD operations", () => {
        beforeEach(() => {
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Song A",
                        ProjectData: "block-data",
                        ProjectImage: null,
                        PublishedData: null,
                        DateLastModified: 1000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };
        });

        it("getCurrentProjectName should return project name", () => {
            expect(storage.getCurrentProjectName()).toBe("Song A");
        });

        it("getCurrentProjectName should return default for missing project", () => {
            storage.data.CurrentProject = "nonexistent";
            expect(storage.getCurrentProjectName()).toBe("My Project");
        });

        it("setRemixedFrom should remember the original project and save", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.setRemixedFrom("proj1", "guitar-song", "Guitar Song");

            expect(storage.data.Projects.proj1.RemixedFrom).toEqual({
                repoName: "guitar-song",
                projectName: "Guitar Song"
            });
            expect(saveSpy).toHaveBeenCalled();
        });

        it("setRemixedFrom should keep the credit when the repo link changes", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            await storage.setRemixedFrom("proj1", "guitar-song", "Guitar Song");
            await storage.addGitRepoData("proj1", "remix-of-guitar-song", "", [], "key");

            expect(storage.data.Projects.proj1.RemixedFrom.repoName).toBe("guitar-song");
        });

        it("setRemixedFrom should do nothing for a missing project or repo", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.setRemixedFrom("nonexistent", "guitar-song", "Guitar Song");
            await storage.setRemixedFrom("proj1", "", "Guitar Song");

            expect(storage.data.Projects.nonexistent).toBeUndefined();
            expect(storage.data.Projects.proj1.RemixedFrom).toBeUndefined();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it("getCurrentProjectID should return current project ID", () => {
            expect(storage.getCurrentProjectID()).toBe("proj1");
        });

        it("setCurrentProjectID should persist the selected project ID", async () => {
            await storage.save();

            await storage.setCurrentProjectID("proj2");

            const persisted = await storage.get(storage.LocalStorageKey);
            expect(persisted.CurrentProject).toBe("proj2");
        });

        it("setCurrentProjectID should keep the new selection when saving fails", async () => {
            jest.spyOn(storage, "save").mockRejectedValueOnce(new Error("quota exceeded"));

            await expect(storage.setCurrentProjectID("proj2")).rejects.toThrow("quota exceeded");

            expect(storage.data.CurrentProject).toBe("proj2");
        });

        it("removeSyncedDrafts should drop only synced drafts matched by a commit", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data.Projects.proj1.commitDrafts = [
                { id: "d1", message: "A", timestamp: 1000, status: "synced" },
                { id: "d2", message: "B", timestamp: 2000, status: "pending" },
                { id: "d3", message: "B", timestamp: 3000, status: "synced" },
                { id: "d4", message: "C", timestamp: 4000, status: "synced" }
            ];
            await storage.removeSyncedDrafts("proj1", [
                { message: "C", date: new Date(4500).toISOString() },
                { message: "B", date: new Date(3500).toISOString() }
            ]);
            expect(storage.data.Projects.proj1.commitDrafts.map(d => d.id)).toEqual(["d1", "d2"]);
            expect(saveSpy).toHaveBeenCalled();
        });

        it("removeSyncedDrafts should match each commit to one draft, newest first", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data.Projects.proj1.commitDrafts = [
                { id: "d1", message: "Save", timestamp: 1000, status: "synced" },
                { id: "d2", message: "Save", timestamp: 2000, status: "synced" }
            ];
            await storage.removeSyncedDrafts("proj1", [
                { message: "Save", date: new Date(2500).toISOString() }
            ]);
            expect(storage.data.Projects.proj1.commitDrafts.map(d => d.id)).toEqual(["d1"]);
        });

        it("removeSyncedDrafts should keep repeated-message drafts the cache does not cover", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            // Five drafts synced in one batch, all with the default message; the cache holds
            // only the newest three commits.
            storage.data.Projects.proj1.commitDrafts = [1, 2, 3, 4, 5].map(n => ({
                id: `d${n}`,
                message: "Offline save",
                timestamp: n * 1000,
                status: "synced"
            }));
            await storage.removeSyncedDrafts(
                "proj1",
                [9000, 8000, 7000].map(t => ({
                    message: "Offline save",
                    date: new Date(t).toISOString()
                }))
            );
            expect(storage.data.Projects.proj1.commitDrafts.map(d => d.id)).toEqual(["d1", "d2"]);
        });

        it("removeSyncedDrafts should not match a draft made after the commit", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            // An older online save with the same message is not this draft's commit.
            storage.data.Projects.proj1.commitDrafts = [
                { id: "d1", message: "Save", timestamp: 5000, status: "synced" }
            ];
            await storage.removeSyncedDrafts("proj1", [
                { message: "Save", date: new Date(4000).toISOString() }
            ]);
            expect(storage.data.Projects.proj1.commitDrafts.map(d => d.id)).toEqual(["d1"]);
        });

        it("removeSyncedDrafts should keep commit order when matching drafts", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            // Commits are newest first, so each match must be older than the previous one.
            storage.data.Projects.proj1.commitDrafts = [
                { id: "d1", message: "A", timestamp: 1000, status: "synced" },
                { id: "d2", message: "B", timestamp: 2000, status: "synced" },
                { id: "d3", message: "A", timestamp: 3000, status: "synced" }
            ];
            await storage.removeSyncedDrafts("proj1", [
                { message: "B", date: new Date(9000).toISOString() },
                { message: "A", date: new Date(8000).toISOString() }
            ]);
            // "B" matches d2; "A" must be older than d2, so it takes d1 and d3 stays.
            expect(storage.data.Projects.proj1.commitDrafts.map(d => d.id)).toEqual(["d3"]);
        });

        it("removeSyncedDrafts should not save when no draft matches", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data.Projects.proj1.commitDrafts = [
                { id: "d1", message: "A", timestamp: 1000, status: "pending" },
                { id: "d2", message: "B", timestamp: 1000, status: "synced" }
            ];
            await storage.removeSyncedDrafts("proj1", [
                { message: "A", date: new Date(2000).toISOString() }
            ]);
            await storage.removeSyncedDrafts("proj1", [{ message: "B", date: "not a date" }]);
            await storage.removeSyncedDrafts("proj1", []);
            await storage.removeSyncedDrafts("nonexistent", [{ message: "A" }]);
            expect(storage.data.Projects.proj1.commitDrafts.length).toBe(2);
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it("deleteProject should remove project and call save", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.deleteProject("proj1");
            expect(storage.data.Projects["proj1"]).toBeUndefined();
            expect(saveSpy).toHaveBeenCalled();
        });

        it("deleteProject should switch CurrentProject to the most recently modified remaining project", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Song A",
                        ProjectData: "data-A",
                        ProjectImage: "img-A",
                        DateLastModified: 1000
                    },
                    proj2: {
                        ProjectName: "Song B",
                        ProjectData: "data-B",
                        ProjectImage: "img-B",
                        DateLastModified: 3000
                    },
                    proj3: {
                        ProjectName: "Song C",
                        ProjectData: "data-C",
                        ProjectImage: "img-C",
                        DateLastModified: 2000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.deleteProject("proj1");

            expect(storage.data.Projects["proj1"]).toBeUndefined();
            expect(storage.getCurrentProjectID()).toBe("proj2");
            expect(storage.data.Projects["proj2"].ProjectData).toBe("data-B");
            expect(saveSpy).toHaveBeenCalled();
        });

        it("deleteProject should tie-break deterministically when DateLastModified is equal or missing", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: { ProjectName: "Song A", DateLastModified: 1000 },
                    projA: { ProjectName: "Song Alpha", DateLastModified: 2000 },
                    projZ: { ProjectName: "Song Zeta", DateLastModified: 2000 }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.deleteProject("proj1");

            expect(storage.getCurrentProjectID()).toBe("projZ");
        });

        it("getLatestProjectID should ignore null or undefined project entries", () => {
            storage.data = {
                Projects: {
                    projA: null,
                    projB: undefined,
                    projValid: { ProjectName: "Valid", DateLastModified: 1000 }
                }
            };

            expect(storage.getLatestProjectID()).toBe("projValid");
        });

        it("deleteProject should clear CurrentProject when the last project is deleted", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: { ProjectName: "Only Song", DateLastModified: 1000 }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.deleteProject("proj1");

            expect(storage.data.Projects["proj1"]).toBeUndefined();
            expect(storage.getCurrentProjectID()).toBeUndefined();
        });

        it("deleteProject should not change CurrentProject when deleting an inactive project", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: { ProjectName: "Song A", DateLastModified: 1000 },
                    proj2: { ProjectName: "Song B", DateLastModified: 2000 }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.deleteProject("proj2");

            expect(storage.data.Projects["proj2"]).toBeUndefined();
            expect(storage.getCurrentProjectID()).toBe("proj1");
            expect(storage.data.Projects["proj1"]).toBeDefined();
        });

        it("deleteProject should handle unknown or repeated deletion without corrupting state", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: { ProjectName: "Song A", DateLastModified: 1000 }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.deleteProject("nonexistent");
            expect(storage.getCurrentProjectID()).toBe("proj1");

            await storage.deleteProject("proj1");
            expect(storage.getCurrentProjectID()).toBeUndefined();

            await storage.deleteProject("proj1");
            expect(storage.getCurrentProjectID()).toBeUndefined();
        });

        it("saveLocally should NOT resurrect a deleted project when active project was deleted and others remain", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Deleted Song",
                        ProjectData: "data-old",
                        DateLastModified: 1000
                    },
                    proj2: {
                        ProjectName: "Remaining Song",
                        ProjectData: "data-keep",
                        DateLastModified: 2000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.deleteProject("proj1");
            expect(storage.getCurrentProjectID()).toBe("proj2");

            await storage.saveLocally("stale-data", "stale-img", "proj1");
            expect(storage.data.Projects["proj1"]).toBeUndefined();
            expect(storage.data.Projects["proj2"].ProjectData).toBe("data-keep");
        });

        it("saveLocally should NOT create a phantom project when last project was deleted and delayed save targets deleted ID", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Only Song",
                        ProjectData: "data-1",
                        DateLastModified: 1000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.deleteProject("proj1");
            expect(storage.getCurrentProjectID()).toBeUndefined();
            expect(Object.keys(storage.data.Projects).length).toBe(0);

            // Delayed save arriving with explicit deleted ID must be ignored
            await storage.saveLocally("stale-data", "stale-img", "proj1");
            expect(storage.data.Projects["proj1"]).toBeUndefined();
            expect(Object.keys(storage.data.Projects).length).toBe(0);
            expect(storage.getCurrentProjectID()).toBeUndefined();

            // Normal save without explicit ID initializes a valid new project
            await storage.saveLocally("new-data", "new-img");
            const newId = storage.getCurrentProjectID();
            expect(newId).toBeDefined();
            expect(newId).not.toBe("proj1");
            expect(Object.keys(storage.data.Projects).length).toBe(1);
            expect(storage.data.Projects[newId].ProjectData).toBe("new-data");
        });

        it("saveLocally should save to explicit existing project without creating phantom project even if CurrentProject is missing", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            const initSpy = jest.spyOn(storage, "initialiseNewProject");
            storage.data = {
                CurrentProject: undefined,
                Projects: {
                    projExisting: {
                        ProjectName: "Existing Song",
                        ProjectData: "data-orig",
                        ProjectImage: "img-orig",
                        DateLastModified: 1000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.saveLocally("data-updated", "img-updated", "projExisting");

            expect(initSpy).not.toHaveBeenCalled();
            expect(Object.keys(storage.data.Projects).length).toBe(1);
            expect(storage.data.Projects["projExisting"].ProjectData).toBe("data-updated");
            expect(storage.data.Projects["projExisting"].ProjectImage).toBe("img-updated");
        });

        it("saveLocally should ignore explicit save targeting non-existent project without creating phantom project", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            const initSpy = jest.spyOn(storage, "initialiseNewProject");
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Song 1",
                        ProjectData: "data-1",
                        DateLastModified: 1000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.saveLocally("phantom-data", "phantom-img", "nonexistent-id");

            expect(initSpy).not.toHaveBeenCalled();
            expect(storage.data.Projects["nonexistent-id"]).toBeUndefined();
            expect(Object.keys(storage.data.Projects).length).toBe(1);
            expect(storage.data.Projects["proj1"].ProjectData).toBe("data-1");
            expect(storage.getCurrentProjectID()).toBe("proj1");
        });

        it("in-flight save paused during active project deletion should not resurrect deleted project or corrupt replacement project", async () => {
            let resolveStorageSet;
            const deferredPromise = new Promise(resolve => {
                resolveStorageSet = resolve;
            });

            const persistedStorage = {};
            storage.LocalStorage = {
                setItem: jest.fn(async (key, val) => {
                    persistedStorage[key] = val;
                }),
                getItem: jest.fn(async key => persistedStorage[key] || null)
            };

            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Active Song",
                        ProjectData: "data-A-orig",
                        ProjectImage: "img-A",
                        DateLastModified: 1000
                    },
                    proj2: {
                        ProjectName: "Replacement Song",
                        ProjectData: "data-B-orig",
                        ProjectImage: "img-B",
                        DateLastModified: 2000
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            await storage.save();

            let pauseHit = false;
            storage.LocalStorage.setItem = jest.fn(async (key, val) => {
                persistedStorage[key] = val;
                if (!pauseHit && key === storage.LocalStorageKey) {
                    pauseHit = true;
                    await deferredPromise;
                }
            });

            // 1. Begin a workspace save for the active project
            const inFlightSave = storage.saveLocally("data-A-modified", "img-A-new", "proj1");

            // 2. Delete active project and transition state while save is in-flight
            const deletePromise = storage.deleteProject("proj1");

            // 3. Resolve the paused in-flight operation
            resolveStorageSet();

            await inFlightSave;
            await deletePromise;

            // 4. Inspect in-memory state and persisted state
            expect(storage.data.Projects["proj1"]).toBeUndefined();
            expect(storage.getCurrentProjectID()).toBe("proj2");
            expect(storage.data.Projects["proj2"].ProjectData).toBe("data-B-orig");

            const persisted = JSON.parse(persistedStorage[storage.LocalStorageKey]);
            expect(persisted.Projects["proj1"]).toBeUndefined();
            expect(persisted.CurrentProject).toBe("proj2");
            expect(persisted.Projects["proj2"].ProjectData).toBe("data-B-orig");
        });

        it("renameProject should update project name", async () => {
            await storage.renameProject("proj1", "New Name");
            expect(storage.data.Projects["proj1"].ProjectName).toBe("New Name");
            expect((await storage.get(storage.LocalStorageKey)).Projects.proj1.ProjectName).toBe(
                "New Name"
            );
        });

        it("like should save liked state", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.like("proj1", true);
            expect(storage.isLiked("proj1")).toBe(true);
            expect(saveSpy).toHaveBeenCalled();
        });

        it("report should save reported state", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.report("proj1", true);
            expect(storage.isReported("proj1")).toBe(true);
            expect(saveSpy).toHaveBeenCalled();
        });
    });

    describe("initialiseNewProject()", () => {
        beforeEach(() => {
            storage.data = {
                Projects: {},
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };
        });

        it("should create a new project with given name", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.initialiseNewProject("My Song", "data", "img");

            const id = storage.data.CurrentProject;
            expect(id).toBeDefined();
            expect(storage.data.Projects[id].ProjectName).toBe("My Song");
            expect(storage.data.Projects[id].ProjectData).toBe("data");
            expect(storage.data.Projects[id].ProjectImage).toBe("img");
            expect(saveSpy).toHaveBeenCalled();
        });

        it("adds a project without switching to it when makeCurrent is false", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data.CurrentProject = "open";

            const id = await storage.initialiseNewProject("Copy", "data", "img", null, {
                makeCurrent: false
            });

            expect(storage.data.CurrentProject).toBe("open");
            expect(storage.data.Projects[id].ProjectName).toBe("Copy");
            expect(saveSpy).toHaveBeenCalled();
        });

        it("should use default name when none provided", async () => {
            jest.spyOn(storage, "save").mockResolvedValue();
            await storage.initialiseNewProject();

            const id = storage.data.CurrentProject;
            expect(storage.data.Projects[id].ProjectName).toBe("My Project");
        });
    });

    describe("generateID()", () => {
        it("should return a string of digits", () => {
            const id = storage.generateID();
            expect(typeof id).toBe("string");
            expect(id).toMatch(/^\d+$/);
        });

        it("should generate unique IDs", () => {
            const ids = new Set();
            for (let i = 0; i < 50; i++) {
                ids.add(storage.generateID());
            }
            // With timestamp + 3 random digits, collisions are very unlikely
            expect(ids.size).toBeGreaterThan(1);
        });
    });

    describe("end-to-end: data loss and recovery scenario", () => {
        it("should recover projects after primary storage corruption", async () => {
            jest.spyOn(console, "warn").mockImplementation();
            jest.spyOn(console, "error").mockImplementation();

            // Simulate a user who has saved projects
            storage.data = {
                Projects: {
                    abc: { ProjectName: "Student Song", ProjectData: "important-blocks" }
                },
                CurrentProject: "abc",
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "student"
            };

            // Save twice to create both primary and backup
            await storage.save();
            storage.data.Projects["abc"].ProjectData = "updated-blocks";
            await storage.save();

            // Simulate corruption: overwrite primary with garbage
            mockLocalforage._store[storage.LocalStorageKey] = "CORRUPTED!!!";

            // Restore should recover from backup
            await storage.restore();

            expect(storage.data).not.toBeNull();
            expect(storage.data.Projects["abc"]).toBeDefined();
            expect(storage.data.Projects["abc"].ProjectName).toBe("Student Song");
        });

        it("should not lose backup when primary is already corrupted on init", async () => {
            jest.spyOn(console, "warn").mockImplementation();
            jest.spyOn(console, "error").mockImplementation();

            // Set up backup data
            const backupData = {
                Projects: { xyz: { ProjectName: "Precious Project" } },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "student"
            };
            await storage.set(storage.BackupStorageKey, backupData);

            // Corrupt primary
            mockLocalforage._store[storage.LocalStorageKey] = "BROKEN";

            // Run restore + initialiseStorage (the init flow minus port())
            await storage.restore();
            await storage.initialiseStorage();

            // Backup should still be intact
            const backup = await storage.get(storage.BackupStorageKey);
            expect(backup).not.toBeNull();

            // Data should be recovered
            expect(storage.data.Projects["xyz"].ProjectName).toBe("Precious Project");
        });
    });
    describe("exportBackup and importBackup", () => {
        it("exports all projects in a versioned backup payload", async () => {
            storage.data = {
                CurrentProject: "p1",
                Projects: {
                    p1: {
                        ProjectName: "Song One",
                        ProjectData: [["block1"]],
                        ProjectImage: "data:image/png;base64,AAA",
                        DateLastModified: 12345
                    },
                    p2: {
                        ProjectName: "Song Two",
                        ProjectData: [["block2"]],
                        ProjectImage: null,
                        DateLastModified: 67890
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            const backup = await storage.exportBackup();
            expect(backup.format).toBe("musicblocks-planet-backup");
            expect(backup.version).toBe(1);
            expect(typeof backup.exportedAt).toBe("string");
            expect(backup.projects).toHaveLength(2);
            expect(backup.projects[0]).toEqual({
                ProjectName: "Song One",
                ProjectData: [["block1"]],
                ProjectImage: "data:image/png;base64,AAA",
                DateLastModified: 12345
            });
        });

        it("imports valid projects without overwriting existing ones or switching CurrentProject", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = {
                CurrentProject: "existing1",
                Projects: {
                    existing1: {
                        ProjectName: "Existing",
                        ProjectData: "existing-data",
                        ProjectImage: null,
                        DateLastModified: 500
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };

            const result = await storage.importBackup({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "Imported Song",
                        ProjectData: [["imported"]],
                        ProjectImage: "data:image/png;base64,BBB",
                        DateLastModified: 1111
                    },
                    {
                        ProjectName: "",
                        ProjectData: null,
                        DateLastModified: 2222
                    },
                    { ProjectName: "Broken Numeric", ProjectData: 42 },
                    { ProjectName: "Broken JSON", ProjectData: "{bad" },
                    { ProjectName: "Missing Data" }
                ]
            });

            expect(result).toEqual({ imported: 2, skipped: 3 });
            expect(storage.data.CurrentProject).toBe("existing1");
            expect(Object.keys(storage.data.Projects)).toHaveLength(3);
            const importedEntry = Object.values(storage.data.Projects).find(
                p => p.ProjectName === "Imported Song"
            );
            expect(importedEntry).toBeDefined();
            expect(importedEntry.ProjectData).toBe(JSON.stringify([["imported"]]));
            expect(importedEntry.ProjectImage).toBe("data:image/png;base64,BBB");
            expect(importedEntry.DateLastModified).toBe(1111);
            const blankEmptyEntry = Object.values(storage.data.Projects).find(
                p => p.ProjectName === storage.defaultProjectName
            );
            expect(blankEmptyEntry).toBeDefined();
            expect(blankEmptyEntry.ProjectData).toBeNull();
            expect(saveSpy).toHaveBeenCalledTimes(1);
        });

        it("strips non-data-URL ProjectImage values and continues save() when BackupStorageKey hits quota", async () => {
            storage.data = { CurrentProject: "p1", Projects: {} };
            await storage.importBackup({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "Remote Image",
                        ProjectData: [["a"]],
                        ProjectImage: "https://example.com/tracker.png"
                    }
                ]
            });
            const inserted = Object.values(storage.data.Projects).find(
                p => p.ProjectName === "Remote Image"
            );
            expect(inserted.ProjectImage).toBeNull();

            // Simulate BackupStorageKey failing on quota while LocalStorageKey succeeds
            jest.spyOn(console, "warn").mockImplementation();
            const origSet = storage.set.bind(storage);
            jest.spyOn(storage, "set").mockImplementation((key, val) => {
                if (key === storage.BackupStorageKey) {
                    return Promise.reject(new Error("QuotaExceededError"));
                }
                return origSet(key, val);
            });
            await expect(storage.save()).resolves.toBeUndefined();
        });

        it("avoids ID collisions and rolls back inserted entries if save() rejects", async () => {
            storage.data = {
                CurrentProject: "dup1",
                Projects: {
                    dup1: {
                        ProjectName: "Existing",
                        ProjectData: [["existing"]],
                        ProjectImage: null,
                        DateLastModified: 500
                    }
                },
                LikedProjects: {},
                ReportedProjects: {},
                DefaultCreatorName: "anonymous"
            };
            jest.spyOn(storage, "generateID")
                .mockReturnValueOnce("dup1")
                .mockReturnValueOnce("unique1")
                .mockReturnValueOnce("unique1")
                .mockReturnValueOnce("unique2");
            jest.spyOn(storage, "save").mockRejectedValueOnce(new Error("disk full"));

            await expect(
                storage.importBackup({
                    format: "musicblocks-planet-backup",
                    version: 1,
                    projects: [
                        { ProjectName: "First", ProjectData: [["a"]] },
                        { ProjectName: "Second", ProjectData: JSON.stringify([["b"]]) }
                    ]
                })
            ).rejects.toThrow("disk full");

            expect(Object.keys(storage.data.Projects)).toEqual(["dup1"]);
        });

        it("rejects invalid backup payloads", async () => {
            await expect(storage.importBackup(null)).rejects.toThrow(
                "Invalid Music Blocks backup file"
            );
            await expect(
                storage.importBackup({ format: "wrong", version: 1, projects: [] })
            ).rejects.toThrow("Invalid Music Blocks backup file");
            await expect(
                storage.importBackup({
                    format: "musicblocks-planet-backup",
                    version: 2,
                    projects: []
                })
            ).rejects.toThrow("Invalid Music Blocks backup file");
        });

        it("initializes storage.data if null and skips save when zero projects are imported", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = null;
            storage.dataLoaded = Promise.resolve();

            const result = await storage.importBackup({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [{ ProjectName: "" }]
            });

            expect(result).toEqual({ imported: 0, skipped: 1 });
            expect(storage.data.Projects).toEqual({});
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it("skips entries whose ProjectData array contains non-array elements", async () => {
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            storage.data = { CurrentProject: "p1", Projects: {} };

            const result = await storage.importBackup({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    { ProjectName: "Null Element", ProjectData: [null] },
                    { ProjectName: "Stringified Null Element", ProjectData: "[null]" },
                    { ProjectName: "Object Element", ProjectData: [{}] },
                    { ProjectName: "Empty Array", ProjectData: [] },
                    { ProjectName: "Valid", ProjectData: [["start"]] }
                ]
            });

            expect(result).toEqual({ imported: 2, skipped: 3 });
            expect(saveSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe("cross-tab commitDrafts preservation", () => {
        const initialData = {
            Projects: {
                proj1: {
                    ProjectName: "Shared Project",
                    ProjectData: "blocks",
                    commitDrafts: []
                }
            },
            CurrentProject: "proj1",
            LikedProjects: {},
            ReportedProjects: {},
            DefaultCreatorName: "anonymous"
        };

        const createTabPair = (seed = initialData) => {
            const sharedStore = createMockLocalforage();
            const storageA = new ProjectStorage(createMockPlanet());
            const storageB = new ProjectStorage(createMockPlanet());
            storageA.LocalStorage = storageB.LocalStorage = sharedStore;
            storageA.data = JSON.parse(JSON.stringify(seed));
            storageB.data = JSON.parse(JSON.stringify(seed));
            return { sharedStore, storageA, storageB };
        };

        const withMockWebLocks = async fn => {
            const locks = new Map();
            const originalLocks = navigator.locks;
            Object.defineProperty(navigator, "locks", {
                configurable: true,
                value: {
                    request: (name, cb) => {
                        const prev = locks.get(name) || Promise.resolve();
                        const next = prev.then(() => cb());
                        locks.set(
                            name,
                            next.catch(() => {})
                        );
                        return next;
                    }
                }
            });
            try {
                return await fn();
            } finally {
                Object.defineProperty(navigator, "locks", {
                    configurable: true,
                    value: originalLocks
                });
            }
        };

        it("stale tab save preserves a newer persisted draft and unrelated field changes", async () => {
            const { sharedStore, storageA, storageB } = createTabPair();

            await storageA.save();

            // Tab A adds a draft
            storageA.data.Projects["proj1"].commitDrafts = [{ id: "draft-A", status: "pending" }];
            await storageA.save();

            // Tab B (stale) renames project and saves
            storageB.data.Projects["proj1"].ProjectName = "Renamed Project";
            await storageB.save();

            const persistedData = JSON.parse(await sharedStore.getItem(storageA.LocalStorageKey));

            expect(persistedData.Projects["proj1"].commitDrafts).toEqual([
                { id: "draft-A", status: "pending" }
            ]);
            expect(persistedData.Projects["proj1"].ProjectName).toEqual("Renamed Project");
        });

        it("independent draft additions from two tabs both survive", async () => {
            const { sharedStore, storageA, storageB } = createTabPair();

            // Tab A adds draft-A
            storageA.data.Projects["proj1"].commitDrafts.push({
                id: "draft-A",
                status: "pending",
                timestamp: 1
            });
            await storageA.save();

            // Tab B adds draft-B (its in-memory state lacks draft-A)
            storageB.data.Projects["proj1"].commitDrafts.push({
                id: "draft-B",
                status: "pending",
                timestamp: 2
            });
            await storageB.save();

            const persistedData = JSON.parse(await sharedStore.getItem(storageA.LocalStorageKey));

            expect(persistedData.Projects["proj1"].commitDrafts).toHaveLength(2);
            expect(persistedData.Projects["proj1"].commitDrafts).toContainEqual({
                id: "draft-A",
                status: "pending",
                timestamp: 1
            });
            expect(persistedData.Projects["proj1"].commitDrafts).toContainEqual({
                id: "draft-B",
                status: "pending",
                timestamp: 2
            });
        });

        it("stale pending state cannot regress a persisted synced draft", async () => {
            const dataWithDraft = JSON.parse(JSON.stringify(initialData));
            dataWithDraft.Projects["proj1"].commitDrafts = [{ id: "draft-A", status: "pending" }];
            const { sharedStore, storageA, storageB } = createTabPair(dataWithDraft);
            await storageA.save();

            // Tab A syncs draft
            storageA.data.Projects["proj1"].commitDrafts[0].status = "synced";
            storageA.data.Projects["proj1"].commitDrafts[0].sha = "12345";
            await storageA.save();

            // Tab B (stale memory still says pending) performs unrelated save
            storageB.data.Projects["proj1"].ProjectName = "Changed Name";
            await storageB.save();

            const persistedData = JSON.parse(await sharedStore.getItem(storageA.LocalStorageKey));

            expect(persistedData.Projects["proj1"].commitDrafts).toEqual([
                { id: "draft-A", status: "synced", sha: "12345" }
            ]);
            expect(persistedData.Projects["proj1"].ProjectName).toEqual("Changed Name");
        });

        it("a draft intentionally removed by the current tab is not resurrected on save", async () => {
            // Start with a synced draft
            const dataWithDraft = JSON.parse(JSON.stringify(initialData));
            dataWithDraft.Projects["proj1"].commitDrafts = [
                { id: "draft-A", status: "synced", message: "A", timestamp: 1, date: "2023-01-01" }
            ];
            const { sharedStore, storageA, storageB } = createTabPair(dataWithDraft);
            // Tab A establishes baseData and persists
            await storageA.save();
            // Tab B establishes baseData
            await storageB.save();

            // Tab A adds another draft
            storageA.data.Projects["proj1"].commitDrafts.push({
                id: "draft-B",
                status: "pending",
                timestamp: 2
            });
            await storageA.save();

            // Tab B intentionally removes the synced draft using the actual method
            await storageB.removeSyncedDrafts("proj1", [
                { message: "A", date: "2023-01-02T00:00:00Z" }
            ]);

            const persistedData = JSON.parse(await sharedStore.getItem(storageA.LocalStorageKey));

            // draft-A should be deleted because Tab B deleted it intentionally (was in its baseData).
            // draft-B should be preserved because Tab B didn't delete it (was not in its baseData).
            expect(persistedData.Projects["proj1"].commitDrafts).toEqual([
                { id: "draft-B", status: "pending", timestamp: 2 }
            ]);
        });

        it("a remote deletion is not undone by a stale local save", async () => {
            // Start with a synced draft
            const dataWithDraft = JSON.parse(JSON.stringify(initialData));
            dataWithDraft.Projects["proj1"].commitDrafts = [
                { id: "draft-A", status: "synced", message: "A", timestamp: 1, date: "2023-01-01" }
            ];
            const { sharedStore, storageA, storageB } = createTabPair(dataWithDraft);
            // Tab A establishes baseData and persists
            await storageA.save();
            // Tab B establishes baseData
            await storageB.save();

            // Tab A intentionally removes the synced draft using the actual method
            await storageA.removeSyncedDrafts("proj1", [
                { message: "A", date: "2023-01-02T00:00:00Z" }
            ]);

            // Tab B (stale) performs an unrelated save (e.g. changing the project name)
            storageB.data.Projects["proj1"].ProjectName = "Changed Name";
            await storageB.save();

            const persistedData = JSON.parse(await sharedStore.getItem(storageA.LocalStorageKey));

            // draft-A should be deleted because Tab A deleted it, and Tab B's save should respect that remote deletion.
            expect(persistedData.Projects["proj1"].commitDrafts).toEqual([]);
            // Tab B's unrelated change should be preserved.
            expect(persistedData.Projects["proj1"].ProjectName).toEqual("Changed Name");
        });

        it("preserves a draft added while a prior save is suspended writing to storage", async () => {
            const sharedStore = createMockLocalforage();
            const storage = new ProjectStorage(createMockPlanet());
            storage.LocalStorage = sharedStore;

            storage.data = JSON.parse(JSON.stringify(initialData));
            await storage.save();

            let releasePrimaryWrite;
            const originalSetItem = sharedStore.setItem.bind(sharedStore);
            let intercepted = false;
            sharedStore.setItem = async (key, val) => {
                if (!intercepted && key === storage.LocalStorageKey) {
                    intercepted = true;
                    await new Promise(resolve => {
                        releasePrimaryWrite = resolve;
                    });
                }
                return originalSetItem(key, val);
            };

            const firstSave = storage.save();
            while (!releasePrimaryWrite) {
                await Promise.resolve();
            }

            const addPromise = storage.addCommitDraft("proj1", {
                id: "draft-during-write",
                message: "Added mid-save",
                data: {},
                timestamp: 100,
                status: "pending"
            });

            releasePrimaryWrite();
            const [added] = await Promise.all([addPromise, firstSave]);
            expect(added).toBe(true);

            const persistedData = JSON.parse(await sharedStore.getItem(storage.LocalStorageKey));
            expect(persistedData.Projects["proj1"].commitDrafts).toEqual([
                {
                    id: "draft-during-write",
                    message: "Added mid-save",
                    data: {},
                    timestamp: 100,
                    status: "pending"
                }
            ]);
        });

        it("serializes overlapping saves across tabs via navigator.locks and preserves both drafts", async () => {
            await withMockWebLocks(async () => {
                const { sharedStore, storageA, storageB } = createTabPair();
                await storageA.save();
                await storageB.save();

                storageA.data.Projects["proj1"].commitDrafts.push({
                    id: "draft-A",
                    status: "pending",
                    timestamp: 1
                });
                storageB.data.Projects["proj1"].commitDrafts.push({
                    id: "draft-B",
                    status: "pending",
                    timestamp: 2
                });

                await Promise.all([storageA.save(), storageB.save()]);

                const persistedData = JSON.parse(
                    await sharedStore.getItem(storageA.LocalStorageKey)
                );
                expect(persistedData.Projects["proj1"].commitDrafts).toEqual([
                    { id: "draft-A", status: "pending", timestamp: 1 },
                    { id: "draft-B", status: "pending", timestamp: 2 }
                ]);
            });
        });

        it("enforces the 5-pending-draft cap against the persisted union across concurrent tabs", async () => {
            await withMockWebLocks(async () => {
                const seeded = JSON.parse(JSON.stringify(initialData));
                seeded.Projects["proj1"].commitDrafts = [
                    { id: "d1", status: "pending", timestamp: 1 },
                    { id: "d2", status: "pending", timestamp: 2 },
                    { id: "d3", status: "pending", timestamp: 3 },
                    { id: "d4", status: "pending", timestamp: 4 }
                ];
                const { sharedStore, storageA, storageB } = createTabPair(seeded);
                await storageA.save();
                await storageB.save();

                const [addedA, addedB] = await Promise.all([
                    storageA.addCommitDraft("proj1", {
                        id: "d5",
                        status: "pending",
                        timestamp: 5
                    }),
                    storageB.addCommitDraft("proj1", {
                        id: "d6",
                        status: "pending",
                        timestamp: 6
                    })
                ]);

                expect(addedA).toBe(true);
                expect(addedB).toBe(false);

                const persistedData = JSON.parse(
                    await sharedStore.getItem(storageA.LocalStorageKey)
                );
                expect(persistedData.Projects["proj1"].commitDrafts).toHaveLength(5);
                expect(persistedData.Projects["proj1"].commitDrafts.map(d => d.id)).toEqual([
                    "d1",
                    "d2",
                    "d3",
                    "d4",
                    "d5"
                ]);
            });
        });
    });
});
