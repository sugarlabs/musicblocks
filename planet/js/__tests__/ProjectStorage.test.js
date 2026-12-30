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

const ProjectStorage = require("../ProjectStorage");
const OfflineCommitManager = require("../OfflineCommitManager");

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
        mockPlanet = createMockPlanet();
        mockLocalforage = createMockLocalforage();
        storage = new ProjectStorage(mockPlanet);
        // Directly assign LocalStorage to skip port() which reads real localStorage
        storage.LocalStorage = mockLocalforage;
    });

    afterEach(() => {
        storage.stopAutoSave();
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

    describe("confirmPendingRepoCreation()", () => {
        const pending = { repoName: "queued", status: "pending" };
        const created = { repoName: "server-renamed", hashedKey: "owned" };

        beforeEach(async () => {
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    song: {
                        ProjectName: "Song",
                        pendingRepoCreation: pending,
                        RecoveredFromDraft: true
                    }
                }
            });
            await storage.restore();
        });

        it("preserves a remote rename while confirming the same creation request", async () => {
            const request = storage.data.Projects.song.pendingRepoCreation;
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { ...storage.data.Projects.song, ProjectName: "Renamed" } }
            });
            await expect(
                storage.confirmPendingRepoCreation("song", request, created)
            ).resolves.toEqual({ ...created, creationRequest: "queued" });
            expect(storage.data.Projects.song.ProjectName).toBe("Renamed");
        });

        it("confirms a creation after a save replaces the request object", async () => {
            const request = storage.data.Projects.song.pendingRepoCreation;
            const otherTab = new ProjectStorage(mockPlanet);
            otherTab.LocalStorage = mockLocalforage;
            await otherTab.restore();
            otherTab.data.Projects.song.ProjectName = "Renamed";
            await otherTab.save();
            await storage.save();
            expect(storage.data.Projects.song.pendingRepoCreation).not.toBe(request);

            await expect(
                storage.confirmPendingRepoCreation("song", request, created)
            ).resolves.toEqual({ ...created, creationRequest: "queued" });
            const { song } = (await storage.get(storage.LocalStorageKey)).Projects;
            expect(song).toMatchObject({
                ProjectName: "Renamed",
                pendingRepoCreation: null,
                GitRepoData: created
            });
        });

        it("returns the matching repository when a recovery copy already adopted it", async () => {
            const request = storage.data.Projects.song.pendingRepoCreation;
            const binding = { ...created, creationRequest: request.repoName };
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    song: {
                        ...storage.data.Projects.song,
                        pendingRepoCreation: null,
                        GitRepoData: binding
                    }
                }
            });

            await expect(storage.confirmPendingRepoCreation("song", request)).resolves.toEqual(
                binding
            );
        });

        it("does not adopt a binding for a different request", async () => {
            const request = storage.data.Projects.song.pendingRepoCreation;
            const base = storage.data.Projects.song;
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    song: {
                        ...base,
                        pendingRepoCreation: null,
                        GitRepoData: { ...created, creationRequest: "another-request" }
                    }
                }
            });

            await expect(storage.confirmPendingRepoCreation("song", request)).resolves.toBeNull();
            expect(storage.data.Projects.song.pendingRepoCreation).toBe(request);
        });

        it.each(["write", "read-back"])(
            "retains a confirmed binding across a failed %s",
            async stage => {
                const request = storage.data.Projects.song.pendingRepoCreation;
                const write = storage.set.bind(storage);
                let fail = true;
                jest.spyOn(storage, "set").mockImplementation(async (key, value) => {
                    if (fail && key === storage.LocalStorageKey) {
                        fail = false;
                        if (stage === "read-back") await write(key, value);
                        throw new Error("storage failure");
                    }
                    return write(key, value);
                });

                await expect(
                    storage.confirmPendingRepoCreation("song", request, created)
                ).rejects.toThrow("storage failure");
                const project = storage.data.Projects.song;
                expect(project.pendingRepoCreation.status).toBe("confirmed");
                expect(project.GitRepoData).toMatchObject(created);
                await storage.save();
                if (stage === "write") {
                    await expect(
                        storage.confirmPendingRepoCreation("song", project.pendingRepoCreation)
                    ).resolves.toEqual({ ...created, creationRequest: "queued" });
                }
                const saved = (await storage.get(storage.LocalStorageKey)).Projects.song;
                expect(saved.pendingRepoCreation).toBeNull();
                expect(saved.GitRepoData).toMatchObject({ ...created, creationRequest: "queued" });
            }
        );
    });

    describe("save()", () => {
        it("restarts synchronization after a previously blocked recovery is saved", async () => {
            mockPlanet.OfflineCommitManager = { triggerSync: jest.fn().mockResolvedValue() };
            storage.data = { Projects: {} };
            storage.recoveryWritePending = true;
            await storage.save();
            jest.runOnlyPendingTimers();
            expect(mockPlanet.OfflineCommitManager.triggerSync).toHaveBeenCalledTimes(1);
            await storage.save();
            jest.runOnlyPendingTimers();
            expect(mockPlanet.OfflineCommitManager.triggerSync).toHaveBeenCalledTimes(1);
        });

        it.each(["rename back", "delete"])(
            "reconciles a recovered copy after a failed write and a remote %s",
            async action => {
                const original = { ProjectData: "original", RecoveredFromDraft: true };
                const baseline = action === "rename back" ? { r: original } : {};
                await storage.set(storage.LocalStorageKey, { Projects: baseline });
                await storage.restore();
                await storage.set(storage.LocalStorageKey, {
                    Projects: { r: { ProjectData: "old", RecoveredFromDraft: true } }
                });
                const write = storage.set.bind(storage);
                jest.spyOn(storage, "set").mockImplementation(async (key, value) => {
                    if (key === storage.LocalStorageKey) throw new Error("full");
                    return write(key, value);
                });
                await expect(storage.save()).rejects.toThrow("full");
                storage.set.mockRestore();
                await storage.set(storage.LocalStorageKey, { Projects: baseline });
                await storage.save();
                expect((await storage.get(storage.LocalStorageKey)).Projects.r).toEqual(baseline.r);
            }
        );

        it("keeps a newly recovered copy until its first durable save", async () => {
            storage.data = { Projects: { r: { ProjectData: "work", RecoveredFromDraft: true } } };
            storage.baseData = JSON.parse(JSON.stringify(storage.data));
            storage.recoveryWritePending = true;
            storage._unpersistedCopies.set(
                "r",
                storage._recoveredCopyContent(storage.data.Projects.r)
            );
            await storage.set(storage.LocalStorageKey, { Projects: {} });
            await storage.save();
            expect((await storage.get(storage.LocalStorageKey)).Projects.r.ProjectData).toBe(
                "work"
            );
        });

        it("refreshes the recovered draft card once across failed writes and retries", async () => {
            const draft = { id: "newer", status: "pending", data: "new work" };
            storage.data = { Projects: { p: { commitDrafts: [draft] } } };
            storage.baseData = JSON.parse(JSON.stringify(storage.data));
            await storage.set(storage.LocalStorageKey, {
                Projects: { p: { commitDrafts: [], BackupRecovery: true } }
            });
            mockPlanet.LocalPlanet.ProjectTable = storage.data.Projects;
            const write = storage.set.bind(storage);
            jest.spyOn(storage, "set").mockImplementation(async (key, value) => {
                if (key === storage.LocalStorageKey) throw new Error("full");
                return write(key, value);
            });
            await expect(storage.save()).rejects.toThrow("full");
            await expect(storage.save()).rejects.toThrow("full");
            storage.set.mockRestore();
            await storage.save();
            const saved = await storage.get(storage.LocalStorageKey);
            expect(
                Object.values(saved.Projects).filter(p => p.ProjectData === "new work")
            ).toHaveLength(1);
            expect(mockPlanet.LocalPlanet.updateProjects).toHaveBeenCalledTimes(1);
        });

        it("should save data under the primary key", async () => {
            storage.data = { Projects: {}, LikedProjects: {} };
            await storage.save();

            const saved = await storage.get(storage.LocalStorageKey);
            expect(saved).toEqual(storage.data);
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

        it("keeps the recovery backup when a retry cannot write the primary", async () => {
            jest.spyOn(console, "error").mockImplementation();
            jest.spyOn(console, "warn").mockImplementation();
            const backup = { Projects: { recovered: { ProjectName: "Recovered" } } };
            await storage.set(storage.BackupStorageKey, backup);
            await storage.set(storage.LocalStorageKey, "{");
            mockLocalforage.setItem.mockRejectedValueOnce(new Error("Disk full"));
            await storage.restore();
            expect(storage.recoveryWritePending).toBe(true);
            await storage.set(storage.LocalStorageKey, {
                Projects: { other: { ProjectName: "Other" } }
            });
            mockLocalforage.setItem.mockRejectedValueOnce(new Error("Still full"));
            await expect(storage.save()).rejects.toThrow("Still full");
            expect(await storage.get(storage.BackupStorageKey)).toEqual(backup);
        });

        it("does not restore a pruned draft after a failed adoption write", async () => {
            await storage.set(storage.LocalStorageKey, { Projects: {} });
            await storage.restore();
            const project = {
                ProjectName: "Adopted",
                RecoveredFromDraft: true,
                commitDrafts: [{ id: "synced-elsewhere", status: "pending" }]
            };
            await storage.set(storage.LocalStorageKey, { Projects: { adopted: project } });
            const commit = jest
                .spyOn(storage, "_commitToStorage")
                .mockRejectedValueOnce(new Error("quota"));
            await expect(storage.save()).rejects.toThrow("quota");
            commit.mockRestore();
            await storage.set(storage.LocalStorageKey, {
                Projects: { adopted: { ...project, commitDrafts: [] } }
            });
            storage.data.Projects.adopted.ProjectName = "Renamed";
            await storage.save();
            expect((await storage.get(storage.LocalStorageKey)).Projects.adopted).toMatchObject({
                ProjectName: "Renamed",
                commitDrafts: []
            });
        });

        it("keeps a submitted workspace edit even when another tab saved a later timestamp", async () => {
            const pendingRepoCreation = { repoName: "queued", status: "pending" };
            const project = { ProjectData: "base", DateLastModified: 1, pendingRepoCreation };
            await storage.set(storage.LocalStorageKey, { Projects: { song: project } });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { ...project, ProjectData: "other", DateLastModified: 100 } }
            });
            storage.data.Projects.song.ProjectData = "local edit";
            storage.data.Projects.song.DateLastModified = 2;
            await storage.save();
            expect((await storage.get(storage.LocalStorageKey)).Projects.song.ProjectData).toBe(
                "local edit"
            );
        });

        it("keeps a newer workspace when a stale tab saves an unrelated change", async () => {
            const pendingRepoCreation = { repoName: "song", status: "pending" };
            const song = {
                ProjectName: "Song",
                ProjectData: "old",
                DateLastModified: 1,
                pendingRepoCreation
            };
            await storage.set(storage.LocalStorageKey, { Projects: { song } });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { ...song, ProjectData: "new", DateLastModified: 2 } }
            });
            storage.data.Projects.song.ProjectName = "Renamed";
            await storage.save();
            expect((await storage.get(storage.LocalStorageKey)).Projects.song).toMatchObject({
                ProjectName: "Renamed",
                ProjectData: "new",
                DateLastModified: 2
            });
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
        it("backs up a valid legacy string-encoded primary", async () => {
            const legacy = JSON.stringify({ Projects: { song: { ProjectName: "Saved" } } });
            await storage.set(storage.LocalStorageKey, legacy);
            storage.data = { Projects: {} };

            await storage.save();

            expect(await storage.get(storage.BackupStorageKey)).toEqual(JSON.parse(legacy));
        });

        it("preserves the backup when a string-encoded primary is malformed", async () => {
            const backup = { Projects: { song: { ProjectName: "Saved" } } };
            await storage.set(storage.BackupStorageKey, backup);
            await storage.set(storage.LocalStorageKey, "invalid json");
            storage.data = { Projects: {} };

            await storage.save();

            expect(await storage.get(storage.BackupStorageKey)).toEqual(backup);
        });

        it("clears the active project when recovery removes its malformed entry", async () => {
            await storage.set(storage.BackupStorageKey, {
                CurrentProject: "bad",
                Projects: { bad: null, good: { ProjectName: "Saved" } }
            });
            await storage.set(storage.LocalStorageKey, { Projects: null });

            await storage.restore();

            expect(storage.getCurrentProjectID()).toBeUndefined();
            expect(storage.data.Projects).toEqual({ good: { ProjectName: "Saved" } });
        });

        it.each([{ Projects: null }, {}, { Projects: [] }, [], 42])(
            "recovers a valid backup when primary has an invalid structure: %j",
            async primary => {
                jest.spyOn(console, "warn").mockImplementation();
                const backup = { Projects: { song: { ProjectData: "saved blocks" } } };
                await storage.set(storage.LocalStorageKey, primary);
                await storage.set(storage.BackupStorageKey, backup);

                await storage.restore();
                await storage.initialiseStorage();

                expect(storage.data.Projects).toEqual(backup.Projects);
                expect(await storage.get(storage.LocalStorageKey)).toMatchObject(backup);
                expect(await storage.get(storage.BackupStorageKey)).toMatchObject(backup);
            }
        );

        it("does not overwrite an invalid backup with a structurally invalid primary", async () => {
            const primary = { Projects: null };
            const backup = { Projects: null, marker: "keep" };
            await storage.set(storage.LocalStorageKey, primary);
            await storage.set(storage.BackupStorageKey, backup);

            await storage.restore();
            await storage.initialiseStorage();
            await storage.save();

            expect(await storage.get(storage.BackupStorageKey)).toEqual(backup);
        });

        it("recovers a legacy string-encoded backup", async () => {
            jest.spyOn(console, "warn").mockImplementation();
            const backup = { Projects: { song: { ProjectData: "saved blocks" } } };
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.set(storage.BackupStorageKey, JSON.stringify(backup));

            await storage.restore();
            expect(storage.data).toEqual(backup);
        });

        it("keeps recovered data in memory when writing the primary fails", async () => {
            jest.spyOn(console, "warn").mockImplementation();
            jest.spyOn(console, "error").mockImplementation();
            const backup = { Projects: { song: { ProjectData: "saved blocks" } } };
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.set(storage.BackupStorageKey, backup);
            jest.spyOn(storage, "set").mockRejectedValueOnce(new Error("storage unavailable"));

            await storage.restore();

            expect(storage.data).toEqual(backup);
            expect(storage.recoveryWritePending).toBe(true);
            expect(await storage.get(storage.BackupStorageKey)).toEqual(backup);
        });

        it("preserves ordinary projects and edits saved by the tab that repaired the library", async () => {
            await storage.set(storage.BackupStorageKey, {
                Projects: { song: { ProjectName: "Original name", ProjectData: "old" } }
            });
            await storage.set(storage.LocalStorageKey, { Projects: null });
            const set = jest.spyOn(storage, "set").mockRejectedValueOnce(new Error("disk full"));
            await storage.restore();
            expect(storage.recoveryWritePending).toBe(true);
            set.mockRestore();

            const other = new ProjectStorage(mockPlanet);
            other.LocalStorage = mockLocalforage;
            await other.restore();
            other.data.Projects.song.ProjectData = "newer";
            other.data.Projects.newSong = { ProjectName: "Another project" };
            await other.save();
            storage.data.Projects.song.ProjectName = "Local rename";

            await storage.save();

            const { song, newSong, ...copies } = (await storage.get(storage.LocalStorageKey))
                .Projects;
            expect(song).toEqual({ ProjectName: "Local rename", ProjectData: "newer" });
            expect(newSong).toEqual({ ProjectName: "Another project" });
            expect(Object.values(copies)).toEqual([
                expect.objectContaining({ RecoveredFromDraft: true, ProjectData: "old" })
            ]);
            expect(storage.recoveryWritePending).toBe(false);
        });

        it("keeps an ordinary recovered project missing from another tab's intervening save", async () => {
            await storage.set(storage.BackupStorageKey, {
                Projects: { rescued: { ProjectName: "Rescued" } }
            });
            await storage.set(storage.LocalStorageKey, null);
            const set = jest.spyOn(storage, "set").mockRejectedValueOnce(new Error("disk full"));
            await storage.restore();
            set.mockRestore();
            await storage.set(storage.LocalStorageKey, {
                Projects: { newer: { ProjectName: "Newer" } }
            });

            await storage.save();

            expect((await storage.get(storage.LocalStorageKey)).Projects).toEqual({
                rescued: { ProjectName: "Rescued" },
                newer: { ProjectName: "Newer" }
            });
        });

        it("keeps recovered projects and backup after full initialization", async () => {
            jest.spyOn(console, "warn").mockImplementation();
            const backup = { Projects: { song: { ProjectData: "saved blocks" } } };
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.set(storage.BackupStorageKey, backup);
            await storage.set(storage.VersionKey, storage.Version);
            global.localforage = mockLocalforage;

            await storage.init();

            expect(storage.data.Projects).toEqual(backup.Projects);
            expect(await storage.get(storage.BackupStorageKey)).toMatchObject(backup);
        });

        it("keeps recovered projects in memory when the primary write fails", async () => {
            jest.spyOn(console, "warn").mockImplementation();
            jest.spyOn(console, "error").mockImplementation();
            const backup = { Projects: { song: { ProjectData: "saved blocks" } } };
            await storage.set(storage.BackupStorageKey, backup);
            await storage.set(storage.VersionKey, storage.Version);
            mockLocalforage._store[storage.LocalStorageKey] = "corrupt!!!";
            mockLocalforage.setItem.mockImplementation(async key => {
                if (key === storage.LocalStorageKey) throw new Error("disk full");
            });
            global.localforage = mockLocalforage;

            await expect(storage.init()).resolves.toBeUndefined();

            expect(storage.data.Projects).toEqual(backup.Projects);
            expect(await storage.get(storage.BackupStorageKey)).toEqual(backup);
        });

        it("loads a legacy primary before falling back to a backup", async () => {
            const primary = { Projects: { song: { ProjectName: "Current" } } };
            await storage.set(storage.LocalStorageKey, JSON.stringify(primary));
            await storage.set(storage.BackupStorageKey, { Projects: {} });
            await storage.restore();
            expect(storage.data).toEqual(primary);
        });

        it("can start with an unreadable backup without writing either record", async () => {
            const primary = { Projects: null };
            const backup = { Projects: { song: { ProjectName: "Song" } } };
            await storage.set(storage.LocalStorageKey, primary);
            await storage.set(storage.BackupStorageKey, backup);
            await storage.set(storage.VersionKey, storage.Version);
            global.localforage = mockLocalforage;
            const get = storage.get.bind(storage);
            jest.spyOn(storage, "get").mockImplementation(async key => {
                if (key === storage.BackupStorageKey) throw new Error("unavailable");
                return get(key);
            });
            mockLocalforage.setItem.mockClear();
            await storage.init();
            await storage.dataLoaded;
            expect(storage.data.Projects).toEqual({});
            expect(mockLocalforage.setItem).not.toHaveBeenCalled();
            expect(await get(storage.LocalStorageKey)).toEqual(primary);
            expect(await get(storage.BackupStorageKey)).toEqual(backup);
        });

        it("preserves a separately keyed repository and readable history on recovery", async () => {
            const binding = { repoName: "existing", hashedKey: "" };
            await storage.set(storage.BackupStorageKey, {
                Projects: {
                    song: {
                        GitRepoData: binding,
                        pendingRepoCreation: { status: "pending", repoName: "existing" },
                        commitDrafts: [{ status: "synced" }, { status: "synced", timestamp: 1e30 }]
                    }
                }
            });
            localStorage.setItem("mb_git_key_existing", "saved-key");
            try {
                await storage.restore();
                const song = storage.data.Projects.song;
                expect(song.GitRepoData).toEqual({ ...binding, hashedKey: "saved-key" });
                expect(song.pendingRepoCreation).toBeNull();
                expect(song.commitDrafts.map(d => new Date(d.timestamp).toISOString())).toEqual([
                    new Date(0).toISOString(),
                    new Date(0).toISOString()
                ]);
            } finally {
                localStorage.removeItem("mb_git_key_existing");
            }
        });

        it("reuses a recovered copy when a stale tab still holds the original draft", async () => {
            const draft = { id: "draft", status: "pending", data: "saved draft" };
            const library = { Projects: { song: { commitDrafts: [draft] } } };
            await storage.set(storage.LocalStorageKey, library);
            const stale = new ProjectStorage(mockPlanet);
            stale.LocalStorage = mockLocalforage;
            await stale.restore();
            await storage.set(storage.BackupStorageKey, library);
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.restore();
            const recoveredId = Object.keys(storage.data.Projects).find(id => id !== "song");

            await stale.save();

            const { song, ...copies } = (await storage.get(storage.LocalStorageKey)).Projects;
            expect(song.commitDrafts).toEqual([]);
            expect(Object.keys(copies)).toEqual([recoveredId]);
            expect(copies[recoveredId].ProjectData).toBe("saved draft");
        });

        it("keeps a recovered copy across two stale saves and respects deliberate deletion", async () => {
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { commitDrafts: [] } }
            });
            const older = new ProjectStorage(mockPlanet);
            older.LocalStorage = mockLocalforage;
            await older.restore();
            await storage.set(storage.BackupStorageKey, {
                Projects: {
                    song: {
                        commitDrafts: [{ status: "pending", data: "snapshot" }]
                    }
                }
            });
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.restore();
            const copy = Object.keys(storage.data.Projects).find(id => id !== "song");
            await older.save();
            await older.save();
            for (const key of [storage.LocalStorageKey, storage.BackupStorageKey]) {
                expect((await storage.get(key)).Projects[copy].ProjectData).toBe("snapshot");
            }
            storage.data.Projects[copy].ProjectName = "Recovered song";
            await storage.save();
            await older.save();
            expect(older.data.Projects[copy].ProjectName).toBe("Recovered song");
            mockPlanet.LocalPlanet.ProjectTable = storage.data.Projects;
            delete older.data.Projects[copy];
            await older.save();
            await storage.save();
            expect((await storage.get(storage.LocalStorageKey)).Projects[copy]).toBeUndefined();
            expect(mockPlanet.LocalPlanet.updateProjects).toHaveBeenCalledTimes(1);
        });

        it("honors deletion before the recovering tab's first ordinary save", async () => {
            await storage.set(storage.BackupStorageKey, {
                Projects: { song: { commitDrafts: [{ status: "pending", data: "snapshot" }] } }
            });
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.restore();
            const copy = Object.keys(storage.data.Projects).find(id => id !== "song");
            expect(copy).toBeDefined();
            const other = new ProjectStorage(mockPlanet);
            other.LocalStorage = mockLocalforage;
            await other.restore();
            await other.deleteProject(copy);
            await storage.save();
            expect((await storage.get(storage.LocalStorageKey)).Projects[copy]).toBeUndefined();
        });

        it("keeps a confirmed repository when a stale tab saves its queued creation", async () => {
            const pending = { status: "pending", repoName: "requested" };
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { pendingRepoCreation: pending } }
            });
            const stale = new ProjectStorage(mockPlanet);
            stale.LocalStorage = mockLocalforage;
            await stale.restore();
            await storage.restore();
            const binding = { repoName: "assigned", hashedKey: "key" };
            await storage.confirmPendingRepoCreation(
                "song",
                storage.data.Projects.song.pendingRepoCreation,
                binding
            );

            await stale.save();

            expect((await storage.get(storage.LocalStorageKey)).Projects.song).toMatchObject({
                GitRepoData: { ...binding, creationRequest: "requested" },
                pendingRepoCreation: null
            });
        });

        it.each([false, true])(
            "keeps recovery and both workspaces across a pre-repair save (local rename: %s)",
            async localRename => {
                const pending = { status: "pending", repoName: "retired" };
                const initial = {
                    ProjectName: "Song",
                    ProjectData: "backup workspace",
                    GitRepoData: { repoName: "retired" },
                    pendingRepoCreation: pending
                };
                await storage.set(storage.BackupStorageKey, { Projects: { song: initial } });
                await storage.set(storage.LocalStorageKey, { Projects: null });
                const set = jest
                    .spyOn(storage, "set")
                    .mockRejectedValueOnce(new Error("disk full"));
                await storage.restore();
                expect(storage.recoveryWritePending).toBe(true);
                set.mockRestore();
                await storage.set(storage.LocalStorageKey, {
                    Projects: { song: { ...initial, ProjectData: "other tab workspace" } }
                });
                if (localRename) storage.data.Projects.song.ProjectName = "Local rename";

                await storage.save();

                const { song, ...copies } = (await storage.get(storage.LocalStorageKey)).Projects;
                expect(song).toMatchObject({
                    ProjectName: localRename ? "Local rename" : "Song",
                    ProjectData: "other tab workspace",
                    BackupRecovery: true,
                    RetiredRepoCreation: { repoName: "retired" },
                    GitRepoData: null,
                    pendingRepoCreation: null
                });
                expect(Object.values(copies)).toEqual([
                    expect.objectContaining({
                        ProjectData: "backup workspace",
                        RecoveredFromDraft: true
                    })
                ]);
            }
        );

        it("does not resurrect a deleted recovered draft when an older tab submits its queue", async () => {
            const draft = { id: "draft", status: "pending", data: "discarded snapshot" };
            const library = { Projects: { song: { commitDrafts: [draft] } } };
            await storage.set(storage.LocalStorageKey, library);
            const stale = new ProjectStorage(mockPlanet);
            stale.LocalStorage = mockLocalforage;
            await stale.restore();
            await storage.set(storage.BackupStorageKey, library);
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.restore();
            const recoveredId = Object.keys(storage.data.Projects).find(id => id !== "song");
            await storage.deleteProject(recoveredId);
            stale.data.Projects.song.commitDrafts.push({
                ...draft,
                id: "new",
                data: "new snapshot"
            });

            await stale.save();

            const { song, ...copies } = (await storage.get(storage.LocalStorageKey)).Projects;
            expect(song.commitDrafts).toEqual([]);
            expect(Object.values(copies).map(copy => copy.ProjectData)).toEqual(["new snapshot"]);
        });

        it("reserves a stored recovery project's ID before allocating a new copy", async () => {
            const draft = { id: "draft", status: "pending", data: "stale snapshot" };
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { commitDrafts: [draft] } }
            });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    song: { BackupRecovery: true, commitDrafts: [] },
                    copy: { RecoveredFromDraft: true, ProjectData: "stored snapshot" }
                }
            });
            jest.spyOn(storage, "generateID").mockReturnValue("copy");

            await storage.save();

            const { song, copy, copy_ } = (await storage.get(storage.LocalStorageKey)).Projects;
            expect(song.commitDrafts).toEqual([]);
            expect(copy.ProjectData).toBe("stored snapshot");
            expect(copy_.ProjectData).toBe("stale snapshot");
        });

        it.each(["reconnect", "recovery"])(
            "retries a failed local-copy write on %s without restoring its draft to the queue",
            async retry => {
                const draft = { id: "draft", status: "pending", data: "stale snapshot" };
                await storage.set(storage.LocalStorageKey, {
                    Projects: { song: { commitDrafts: [draft] } }
                });
                await storage.restore();
                await storage.set(storage.LocalStorageKey, {
                    Projects: { song: { BackupRecovery: true, commitDrafts: [] } }
                });
                const set = storage.set.bind(storage);
                const write = jest.spyOn(storage, "set").mockImplementation(async (key, value) => {
                    if (key === storage.LocalStorageKey) throw new Error("disk full");
                    return set(key, value);
                });

                await expect(storage.recoverIncompatibleDrafts("song")).rejects.toThrow(
                    "disk full"
                );
                expect(storage.hasUnpersistedRecoveredCopies).toBe(true);
                expect(storage.data.Projects.song.commitDrafts).toEqual([]);
                write.mockRestore();

                const syncPending = jest.fn();
                if (retry === "reconnect") {
                    await OfflineCommitManager.prototype._onOnline.call({
                        storage,
                        syncPending,
                        _hasPendingRepo: () => false
                    });
                } else {
                    await storage.recoverIncompatibleDrafts("song");
                }

                const { song, ...copies } = (await storage.get(storage.LocalStorageKey)).Projects;
                expect(song.commitDrafts).toEqual([]);
                expect(Object.values(copies)).toEqual([
                    expect.objectContaining({ ProjectData: "stale snapshot" })
                ]);
                expect(storage.hasUnpersistedRecoveredCopies).toBe(false);
                expect(syncPending).not.toHaveBeenCalled();
            }
        );

        it.each([
            [false, false],
            [true, false],
            [false, true],
            [true, true]
        ])(
            "preserves recovery edits across retry: edited=%s, remote deleted=%s",
            async (edited, deleted) => {
                const draft = { id: "draft", status: "pending", data: "original" };
                const source = storage._recoveredDraftSource("song", draft);
                await storage.set(storage.LocalStorageKey, {
                    Projects: { song: { commitDrafts: [draft] } }
                });
                await storage.restore();
                await storage.set(storage.LocalStorageKey, {
                    Projects: { song: { BackupRecovery: true, commitDrafts: [] } }
                });

                const write = storage.set.bind(storage);
                const fail = jest
                    .spyOn(storage, "set")
                    .mockImplementation(async (key, value, verify) => {
                        if (key === storage.LocalStorageKey) throw new Error("disk full");
                        return write(key, value, verify);
                    });
                await expect(storage.recoverIncompatibleDrafts("song")).rejects.toThrow(
                    "disk full"
                );
                const localId = Object.keys(storage.data.Projects).find(id => id !== "song");
                const copy = storage.data.Projects[localId];
                await write(storage.LocalStorageKey, {
                    Projects: {
                        song: { BackupRecovery: true, commitDrafts: [] },
                        remote: { ...copy, DateLastModified: copy.DateLastModified + 1 }
                    }
                });
                if (edited)
                    await expect(storage.saveLocally("edited", undefined, localId)).rejects.toThrow(
                        "disk full"
                    );
                if (deleted) {
                    const otherTab = new ProjectStorage(mockPlanet);
                    otherTab.LocalStorage = mockLocalforage;
                    await otherTab.restore();
                    await otherTab.deleteProject("remote");
                    if (edited) {
                        await expect(storage.persistRecoveredCopies()).rejects.toThrow("disk full");
                        expect(storage.hasUnpersistedRecoveredCopies).toBe(true);
                    }
                }
                fail.mockRestore();

                await storage.persistRecoveredCopies();
                await storage.save();
                const library = await storage.get(storage.LocalStorageKey);
                const saved = library.Projects;
                if (deleted) {
                    expect(saved.remote).toBeUndefined();
                    expect(library.DiscardedRecoveredDraftSources).toContain(source);
                } else
                    expect(saved.remote).toMatchObject({
                        ProjectData: "original",
                        RecoveredDraftSource: source
                    });
                if (edited) {
                    expect(saved[localId].ProjectData).toBe("edited");
                    expect(saved[localId].RecoveredDraftSource).not.toBe(source);
                } else {
                    expect(saved[localId]).toBeUndefined();
                }
            }
        );

        it.each(["replacement binding", "deleted project"])(
            "keeps another tab's %s when reconnect persists a recovered copy",
            async change => {
                const binding = { repoName: "original", hashedKey: "key" };
                const draft = {
                    id: "draft",
                    repoName: "original",
                    status: "pending",
                    data: "draft"
                };
                const pending = { repoName: "queued", status: "pending" };
                const unrelated =
                    change === "deleted project"
                        ? { pendingRepoCreation: pending, ProjectData: "queued workspace" }
                        : { GitRepoData: binding, commitDrafts: [draft] };
                const recover = {
                    commitDrafts: [{ id: "lost", data: "recover me", status: "pending" }]
                };
                await storage.set(storage.LocalStorageKey, { Projects: { recover, unrelated } });
                await storage.restore();
                await storage.set(storage.LocalStorageKey, {
                    Projects: { recover: { BackupRecovery: true, commitDrafts: [] }, unrelated }
                });
                mockLocalforage.setItem.mockRejectedValueOnce(new Error("disk full"));
                await expect(storage.recoverIncompatibleDrafts("recover")).rejects.toThrow(
                    "disk full"
                );

                const otherTab = new ProjectStorage(mockPlanet);
                otherTab.LocalStorage = mockLocalforage;
                await otherTab.restore();
                const replacement = { repoName: "replacement", hashedKey: "new-key" };
                if (change === "deleted project") await otherTab.deleteProject("unrelated");
                else
                    await otherTab.addGitRepoData(
                        "unrelated",
                        replacement.repoName,
                        "",
                        [],
                        replacement.hashedKey
                    );

                const server = {
                    addProject: jest.fn((payload, done) => done({ success: false })),
                    editProject: jest.fn((repo, key, data, message, done) =>
                        done({ success: false })
                    )
                };
                const manager = Object.assign(Object.create(OfflineCommitManager.prototype), {
                    storage,
                    server,
                    _syncingProjects: {},
                    refreshCache: jest.fn()
                });
                await manager._onOnline();

                const saved = (await storage.get(storage.LocalStorageKey)).Projects;
                expect(Object.values(saved)).toContainEqual(
                    expect.objectContaining({ RecoveredFromDraft: true, ProjectData: "recover me" })
                );
                if (change === "deleted project") expect(saved.unrelated).toBeUndefined();
                else expect(saved.unrelated.GitRepoData).toMatchObject(replacement);
                expect(server.addProject).not.toHaveBeenCalled();
                expect(server.editProject).not.toHaveBeenCalled();
                expect(storage.hasUnpersistedRecoveredCopies).toBe(false);
            }
        );

        it("inherits a successor's creation snapshot without replacing stale-tab edits", async () => {
            const pending = { repoName: "retired", status: "pending" };
            const successor = {
                repoName: "replacement",
                status: "pending",
                initialProjectData: "successor data"
            };
            storage.data = {
                Projects: { song: { pendingRepoCreation: pending, ProjectData: "local edits" } }
            };
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    song: {
                        RetiredRepoCreation: { repoName: pending.repoName },
                        pendingRepoCreation: successor,
                        ProjectData: "successor data"
                    }
                }
            });

            await storage.save();

            const song = (await storage.get(storage.LocalStorageKey)).Projects.song;
            expect(song.ProjectData).toBe("local edits");
            expect(song.pendingRepoCreation).toEqual({
                ...successor,
                initialProjectData: "successor data"
            });
        });

        it.each(["current", "old"])(
            "rolls back a rejected offline save targeting %s",
            async repoName => {
                const project = {
                    ProjectName: "Song",
                    GitRepoData: { repoName: "current", hashedKey: "key" },
                    commitDrafts: []
                };
                await storage.set(storage.LocalStorageKey, { Projects: { song: project } });
                await storage.restore();
                const original = storage._commitToStorage.bind(storage);
                const save = jest
                    .spyOn(storage, "_commitToStorage")
                    .mockRejectedValueOnce(new Error("quota"));
                await expect(
                    storage.addCommitDraft("song", {
                        id: "no",
                        repoName,
                        data: "snapshot",
                        status: "pending"
                    })
                ).rejects.toThrow("quota");
                expect(Object.keys(storage.data.Projects)).toEqual(["song"]);
                expect(storage.data.Projects.song.commitDrafts).toEqual([]);
                expect(storage._unpersistedCopies.size).toBe(0);
                save.mockImplementation(original);
                await storage.addCommitDraft("song", {
                    id: "yes",
                    repoName,
                    data: "snapshot",
                    status: "pending"
                });
                expect(Object.keys(storage.data.Projects)).toHaveLength(repoName === "old" ? 2 : 1);
            }
        );

        it("recognizes a saved draft when the primary read-back fails", async () => {
            const project = { ProjectName: "Song", commitDrafts: [] };
            await storage.set(storage.LocalStorageKey, { Projects: { song: project } });
            await storage.restore();
            const write = storage.set.bind(storage);
            jest.spyOn(storage, "set").mockImplementation(async (key, value) => {
                await write(key, value);
                if (key === storage.LocalStorageKey) throw new Error("verification unavailable");
            });
            await expect(
                storage.addCommitDraft("song", { id: "draft", status: "pending" })
            ).resolves.toBe(true);
            expect(storage.data.Projects.song.commitDrafts).toHaveLength(1);
        });

        it("protects the backup when an existing copy does not prove the full recovery write", async () => {
            const song = {
                GitRepoData: { repoName: "current", hashedKey: "key" },
                commitDrafts: []
            };
            const copy = {
                FallbackDraftProject: "song",
                ProjectData: "snapshot",
                RecoveredFromDraft: true
            };
            const rescued = { ProjectName: "Rescued", ProjectData: "work" };
            const backup = { Projects: { song, copy, rescued } };
            await storage.set(storage.BackupStorageKey, backup);
            await storage.set(storage.LocalStorageKey, { Projects: null });
            const set = jest.spyOn(storage, "set").mockRejectedValueOnce(new Error("quota"));
            await storage.restore();
            await storage.set(storage.LocalStorageKey, { Projects: { song, copy } });
            set.mockRejectedValueOnce(new Error("quota"));
            await expect(
                storage.addCommitDraft("song", { id: "draft", repoName: "old", data: "snapshot" })
            ).rejects.toThrow("quota");
            expect(storage.recoveryWritePending).toBe(true);
            expect(await storage.get(storage.BackupStorageKey)).toEqual(backup);
            expect(storage.data.Projects.rescued).toEqual(rescued);
            await storage.save();
            expect(storage.recoveryWritePending).toBe(false);
            expect((await storage.get(storage.LocalStorageKey)).Projects.rescued).toEqual(rescued);
        });

        it("normalizes a malformed recovered project timestamp and preserves valid ones", async () => {
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.set(storage.BackupStorageKey, {
                Projects: {
                    bad: { DateLastModified: { toString: null } },
                    good: { DateLastModified: 123 }
                }
            });
            await storage.restore();
            expect(storage.data.Projects.bad.DateLastModified).toBe(0);
            expect(storage.data.Projects.good.DateLastModified).toBe(123);
        });

        it("retires a queued creation when Publisher stores a confirmed binding", async () => {
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    song: { pendingRepoCreation: { repoName: "queued", status: "pending" } }
                }
            });
            await storage.restore();
            await storage.addGitRepoData("song", "queued", "", [], "");
            expect(storage.data.Projects.song.pendingRepoCreation).toMatchObject({
                status: "pending"
            });
            await storage.addGitRepoData("song", "published", "", [], "confirmed-key");
            await storage.restore();
            expect(storage.data.Projects.song).toMatchObject({
                GitRepoData: { repoName: "published", hashedKey: "confirmed-key" },
                RetiredRepoCreation: { repoName: "queued" },
                pendingRepoCreation: null
            });
        });

        it.each([false, true])(
            "preserves a binding published between offline queue writes: %s",
            async publishBetweenWrites => {
                await storage.set(storage.LocalStorageKey, { Projects: { song: {} } });
                await storage.restore();
                const otherTab = new ProjectStorage(mockPlanet);
                otherTab.LocalStorage = mockLocalforage;
                const addBinding = storage.addGitRepoData.bind(storage);
                jest.spyOn(storage, "addGitRepoData").mockImplementationOnce(async (...args) => {
                    if (publishBetweenWrites) {
                        await otherTab.restore();
                        await otherTab.addGitRepoData("song", "published", "", [], "confirmed");
                    }
                    return addBinding(...args);
                });

                const manager = { storage, _buildRepoName: () => "queued" };
                await OfflineCommitManager.prototype.queueRepoCreation.call(manager, "song", {
                    projectName: "Song"
                });
                const expected = publishBetweenWrites
                    ? {
                          GitRepoData: { repoName: "published", hashedKey: "confirmed" },
                          pendingRepoCreation: null
                      }
                    : {
                          GitRepoData: { repoName: "queued", hashedKey: "" },
                          pendingRepoCreation: { repoName: "queued", status: "pending" }
                      };
                expect(storage.data.Projects.song).toMatchObject(expected);
                expect((await storage.get(storage.LocalStorageKey)).Projects.song).toMatchObject(
                    expected
                );
            }
        );

        it("persists an uncommitted duplicate recovery copy before acknowledging it", async () => {
            const project = {
                ProjectName: "Song",
                GitRepoData: { repoName: "current", hashedKey: "key" },
                commitDrafts: []
            };
            storage.data = {
                Projects: {
                    song: project,
                    copy: {
                        FallbackDraftProject: "song",
                        ProjectData: "snapshot",
                        RecoveredFromDraft: true
                    }
                }
            };
            storage._unpersistedCopies.set(
                "copy",
                storage._recoveredCopyContent(storage.data.Projects.copy)
            );
            storage.recoveryWritePending = true;
            await expect(
                storage.addCommitDraft("song", { id: "draft", repoName: "old", data: "snapshot" })
            ).resolves.toBe("local-copy");
            expect((await storage.get(storage.LocalStorageKey)).Projects.copy.ProjectData).toBe(
                "snapshot"
            );
            expect(storage.recoveryWritePending).toBe(false);
        });

        it("moves incompatible queued drafts to local projects and bounds repeated fallback copies", async () => {
            const inactive = { repoName: "old", id: "queued", data: "queued", status: "pending" };
            const project = {
                ProjectName: "Song",
                GitRepoData: { repoName: "current", hashedKey: "key" },
                commitDrafts: [inactive]
            };
            await storage.set(storage.LocalStorageKey, { Projects: { song: project } });
            await storage.restore();
            await expect(storage.recoverIncompatibleDrafts("song")).resolves.toBe(1);
            expect(storage.data.Projects.song.commitDrafts).toEqual([]);
            for (let i = 0; i < 5; i++) {
                await expect(
                    storage.addCommitDraft("song", { ...inactive, id: String(i), data: String(i) })
                ).resolves.toBe("local-copy");
            }
            await expect(
                storage.addCommitDraft("song", { ...inactive, id: "duplicate", data: "0" })
            ).resolves.toBe("local-copy");
            await expect(
                storage.addCommitDraft("song", { ...inactive, id: "extra", data: "extra" })
            ).resolves.toBe("local-copy-cap");
            expect(Object.keys(storage.data.Projects)).toHaveLength(7);
        });

        it("keeps a stale commit as a local copy when its creation request was retired", async () => {
            const pending = { repoName: "retired", status: "pending" };
            const song = {
                ProjectName: "Song",
                pendingRepoCreation: pending,
                GitRepoData: { repoName: "retired" },
                commitDrafts: []
            };
            await storage.set(storage.LocalStorageKey, { Projects: { song } });
            await storage.restore();
            await storage.set(storage.LocalStorageKey, {
                Projects: {
                    song: {
                        ...song,
                        BackupRecovery: true,
                        RetiredRepoCreation: { repoName: "retired" },
                        pendingRepoCreation: { repoName: "replacement", status: "pending" },
                        GitRepoData: { repoName: "replacement" }
                    }
                }
            });

            await expect(
                storage.addCommitDraft("song", {
                    id: "commit",
                    status: "pending",
                    repoName: "retired",
                    data: "local snapshot"
                })
            ).resolves.toBe("local-copy");

            const { song: saved, ...copies } = (await storage.get(storage.LocalStorageKey))
                .Projects;
            expect(saved.GitRepoData.repoName).toBe("replacement");
            expect(saved.commitDrafts).toEqual([]);
            expect(Object.values(copies)).toEqual([
                expect.objectContaining({ ProjectData: "local snapshot", GitRepoData: null })
            ]);
        });

        it("queues new drafts against a confirmed binding with the retired slug", async () => {
            const song = {
                ProjectName: "Song",
                GitRepoData: { repoName: "retired", hashedKey: "confirmed" },
                RetiredRepoCreation: { repoName: "retired" },
                commitDrafts: []
            };
            await storage.set(storage.LocalStorageKey, { Projects: { song } });
            await storage.restore();
            const draft = {
                id: "commit",
                status: "pending",
                repoName: "retired",
                data: "local edit"
            };
            await expect(storage.addCommitDraft("song", draft)).resolves.toBe(true);
            expect((await storage.get(storage.LocalStorageKey)).Projects.song.commitDrafts).toEqual(
                [draft]
            );
        });

        it("does not revive retired repository creation from a stale tab", async () => {
            const pending = { repoName: "old", status: "pending" };
            const song = {
                pendingRepoCreation: pending,
                GitRepoData: { repoName: "old", hashedKey: "" }
            };
            await storage.set(storage.LocalStorageKey, { Projects: { song } });
            const stale = new ProjectStorage(mockPlanet);
            stale.LocalStorage = mockLocalforage;
            await stale.restore();
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.set(storage.BackupStorageKey, { Projects: { song } });
            await storage.restore();
            await stale.save();
            expect((await storage.get(storage.LocalStorageKey)).Projects.song).toMatchObject({
                pendingRepoCreation: null,
                GitRepoData: null
            });
        });

        it("recovers distinct snapshots that share an ID when the primary is invalid", async () => {
            const draft = { id: "same", status: "pending", data: "first" };
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.set(storage.BackupStorageKey, {
                Projects: { song: { commitDrafts: [draft, { ...draft, data: "other" }, draft] } }
            });
            await storage.restore();

            const { song, ...copies } = storage.data.Projects;
            expect(song.commitDrafts).toEqual([]);
            expect(
                Object.values(copies)
                    .map(copy => copy.ProjectData)
                    .sort()
            ).toEqual(["first", "other"]);
        });

        it("deduplicates recovered drafts without IDs after a stale tab shifts the queue", async () => {
            const draft = { status: "pending", data: "snapshot" };
            await storage.set(storage.LocalStorageKey, {
                Projects: { song: { commitDrafts: [draft, { ...draft }] } }
            });
            const stale = new ProjectStorage(mockPlanet);
            stale.LocalStorage = mockLocalforage;
            await stale.restore();
            stale.data.Projects.song.commitDrafts.unshift({ ...draft, data: "stale tab edit" });
            await storage.set(storage.BackupStorageKey, await storage.get(storage.LocalStorageKey));
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.restore();
            await stale.save();

            const { song, ...copies } = (await storage.get(storage.LocalStorageKey)).Projects;
            expect(song.commitDrafts).toEqual([]);
            expect(
                Object.values(copies)
                    .map(copy => copy.ProjectData)
                    .sort()
            ).toEqual(["snapshot", "snapshot", "stale tab edit"]);
        });

        it("normalizes malformed history and preserves duplicate draft snapshots locally", async () => {
            const draft = { id: "same", status: "pending", data: "[]" };
            await storage.set(storage.BackupStorageKey, {
                Projects: {
                    song: {
                        cachedCommits: {},
                        commitDrafts: [draft, { ...draft, data: "second" }]
                    },
                    other: { cachedCommits: {} }
                }
            });
            await storage.restore();
            const { song, other, ...copies } = storage.data.Projects;
            expect(song.commitDrafts).toHaveLength(1);
            expect(song.cachedCommits).toEqual([]);
            expect(other.cachedCommits).toEqual([]);
            expect(Object.values(copies)[0].ProjectData).toBe("second");
        });

        it("keeps queued creation and unsent drafts on their original project when the primary is missing", async () => {
            const song = {
                GitRepoData: { repoName: "song", hashedKey: "" },
                pendingRepoCreation: { repoName: "song", status: "pending" },
                commitDrafts: [
                    { id: "one", status: "pending", data: "[]", message: "first", timestamp: 100 }
                ]
            };
            await storage.set(storage.BackupStorageKey, { Projects: { song } });
            await storage.restore();
            await storage.initialiseStorage();
            await storage.restore();
            expect(storage.data.Projects).toEqual({ song });
        });

        it("recovers without coercing malformed names or a malformed current project", async () => {
            const invalid = { toString: null };
            await storage.set(storage.LocalStorageKey, { Projects: null });
            await storage.set(storage.BackupStorageKey, {
                CurrentProject: invalid,
                Projects: {
                    song: {
                        ProjectName: invalid,
                        commitDrafts: [{ status: "pending", message: invalid, data: "[]" }]
                    }
                }
            });
            await storage.restore();
            await storage.initialiseStorage();
            await storage.dataLoaded;
            expect(storage.data.CurrentProject).toBeUndefined();
            expect(Object.values(storage.data.Projects).map(p => p.ProjectName)).toEqual(
                expect.arrayContaining(["My Project", "My Project - Recovered draft"])
            );
        });

        it.each([null, { Projects: null }])(
            "recovers pending snapshots locally without replaying outdated operations for %j",
            async invalidPrimary => {
                const draft = {
                    id: "draft",
                    status: "pending",
                    data: [[0, "start"]],
                    message: "First"
                };
                const backup = {
                    Projects: {
                        song: {
                            ProjectName: "Song",
                            GitRepoData: { repoName: "repo", hashedKey: "key" },
                            pendingRepoCreation: { status: "pending" },
                            commitDrafts: [null, draft]
                        },
                        queued: {
                            GitRepoData: { repoName: "placeholder", hashedKey: "" },
                            pendingRepoCreation: { status: "pending" }
                        }
                    }
                };
                await storage.set(storage.LocalStorageKey, invalidPrimary);
                await storage.set(storage.BackupStorageKey, backup);
                await storage.restore();
                await storage.initialiseStorage();
                await storage.restore();
                const { song, queued, ...copies } = storage.data.Projects;
                expect(song.GitRepoData).toEqual(backup.Projects.song.GitRepoData);
                expect(song.pendingRepoCreation).toBeNull();
                expect(queued.GitRepoData).toBeNull();
                expect(queued.pendingRepoCreation).toBeNull();
                expect(song.commitDrafts).toEqual([]);
                expect(Object.values(copies)).toEqual([
                    expect.objectContaining({
                        ProjectData: JSON.stringify(draft.data),
                        GitRepoData: null,
                        ProjectName: "Song - First"
                    })
                ]);
                expect(await storage.get(storage.BackupStorageKey)).toEqual(backup);
            }
        );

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
            const saveSpy = jest.spyOn(storage, "save").mockResolvedValue();
            await storage.renameProject("proj1", "New Name");
            expect(storage.data.Projects["proj1"].ProjectName).toBe("New Name");
            expect(saveSpy).toHaveBeenCalled();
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
