/**
 * @jest-environment jsdom
 */

/**
 * @license
 * MusicBlocks v3.6.x
 *
 * Copyright (C) 2026 AdityaM-IITH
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

const { Planet } = require("../Planet.js");
global._ = jest.fn(str => str);

describe("Planet", () => {
    it("should be defined", () => {
        expect(Planet).toBeDefined();
    });

    it("should initialize with correct default values", () => {
        const mockStorage = {};
        const planet = new Planet(true, mockStorage);
        expect(planet.IsMusicBlocks).toBe(true);
        expect(planet.LocalStorage).toBe(mockStorage);
        expect(planet.UserIDCookie).toBe("UserID");
    });

    describe("prepareUserID", () => {
        let planet;
        let mockStorage;

        beforeEach(() => {
            mockStorage = {};
            planet = new Planet(true, mockStorage);
            global.getCookie = jest.fn();
            global.setCookie = jest.fn();
            planet.ProjectStorage = {
                generateID: jest.fn().mockReturnValue("generated-id")
            };
        });

        afterEach(() => {
            delete global.getCookie;
            delete global.setCookie;
        });

        it("should use existing cookie if present", () => {
            global.getCookie.mockReturnValue("existing-id");
            planet.prepareUserID();
            expect(planet.UserID).toBe("existing-id");
            expect(global.setCookie).not.toHaveBeenCalled();
        });

        it("should generate new ID if cookie is empty", () => {
            global.getCookie.mockReturnValue("");
            planet.prepareUserID();
            expect(planet.UserID).toBe("generated-id");
            expect(planet.ProjectStorage.generateID).toHaveBeenCalled();
            expect(global.setCookie).toHaveBeenCalledWith("UserID", "generated-id", 3650);
        });
    });

    describe("open", () => {
        let planet;

        beforeEach(() => {
            planet = new Planet(true, {});
            console.warn = jest.fn();
        });

        it("should warn if LocalPlanet is null", () => {
            planet.LocalPlanet = null;
            planet.open("test-image");
            expect(console.warn).toHaveBeenCalledWith("Local Planet unavailable");
        });

        it("should update LocalPlanet and set oldCurrentProjectID if LocalPlanet exists", () => {
            const mockLocalPlanet = {
                setCurrentProjectImage: jest.fn(),
                updateProjects: jest.fn()
            };
            const mockProjectStorage = {
                getCurrentProjectID: jest.fn().mockReturnValue("project-123")
            };
            planet.LocalPlanet = mockLocalPlanet;
            planet.ProjectStorage = mockProjectStorage;

            planet.open("test-image");

            expect(mockLocalPlanet.setCurrentProjectImage).toHaveBeenCalledWith("test-image");
            expect(mockLocalPlanet.updateProjects).toHaveBeenCalled();
            expect(planet.oldCurrentProjectID).toBe("project-123");
        });
    });

    describe("saveLocally", () => {
        it("should call ProjectStorage.saveLocally", () => {
            const planet = new Planet(true, {});
            const mockStorage = { saveLocally: jest.fn() };
            planet.ProjectStorage = mockStorage;
            planet.saveLocally("data", "image");
            expect(mockStorage.saveLocally).toHaveBeenCalledWith("data", "image");
        });
    });

    describe("saveThumbnail", () => {
        it("should call ProjectStorage.saveThumbnail", () => {
            const planet = new Planet(true, {});
            const mockStorage = { saveThumbnail: jest.fn().mockResolvedValue() };
            planet.ProjectStorage = mockStorage;
            planet.saveThumbnail("image", "proj1");
            expect(mockStorage.saveThumbnail).toHaveBeenCalledWith("image", "proj1");
        });

        it("should pass undefined projectId safely", () => {
            const planet = new Planet(true, {});
            const mockStorage = { saveThumbnail: jest.fn().mockResolvedValue() };
            planet.ProjectStorage = mockStorage;
            planet.saveThumbnail("image", undefined);
            expect(mockStorage.saveThumbnail).toHaveBeenCalledWith("image", undefined);
        });

        it("updates DOM image when persistence succeeds and project exists", async () => {
            const planet = new Planet(true, {});
            planet.LocalPlanet = {};
            planet.ProjectStorage = {
                data: { Projects: { proj1: { ProjectName: "Test" } } },
                saveThumbnail: jest.fn().mockResolvedValue()
            };
            const cardImg = document.createElement("img");
            cardImg.id = "local-project-image-proj1";
            cardImg.src = "old-thumb";
            document.body.appendChild(cardImg);

            await planet.saveThumbnail("data:image/png;base64,new", "proj1");
            expect(cardImg.src).toBe("data:image/png;base64,new");
            cardImg.remove();
        });

        it("falls back to ImageDataURL in DOM when image is null", async () => {
            const planet = new Planet(true, {});
            planet.LocalPlanet = {};
            planet.ProjectStorage = {
                ImageDataURL: "fallback-default",
                data: { Projects: { proj1: { ProjectName: "Test" } } },
                saveThumbnail: jest.fn().mockResolvedValue()
            };
            const cardImg = document.createElement("img");
            cardImg.id = "local-project-image-proj1";
            cardImg.src = "old-thumb";
            document.body.appendChild(cardImg);

            await planet.saveThumbnail(null, "proj1");
            expect(cardImg.src).toBe("http://localhost/fallback-default");
            cardImg.remove();
        });

        it("does not update DOM if ProjectStorage.saveThumbnail rejects", async () => {
            const planet = new Planet(true, {});
            planet.LocalPlanet = {};
            planet.ProjectStorage = {
                data: { Projects: { proj1: { ProjectName: "Test" } } },
                saveThumbnail: jest.fn().mockRejectedValue(new Error("Disk full"))
            };
            const cardImg = document.createElement("img");
            cardImg.id = "local-project-image-proj1";
            cardImg.src = "initial-thumb";
            document.body.appendChild(cardImg);

            await expect(planet.saveThumbnail("new-thumb", "proj1")).rejects.toThrow("Disk full");
            expect(cardImg.src).toBe("http://localhost/initial-thumb");
            cardImg.remove();
        });

        it("does not update DOM if project does not exist in storage", async () => {
            const planet = new Planet(true, {});
            planet.LocalPlanet = {};
            planet.ProjectStorage = {
                data: { Projects: {} },
                saveThumbnail: jest.fn().mockResolvedValue()
            };
            const cardImg = document.createElement("img");
            cardImg.id = "local-project-image-deleted";
            cardImg.src = "initial-thumb";
            document.body.appendChild(cardImg);

            await planet.saveThumbnail("new-thumb", "deleted");
            expect(cardImg.src).toBe("http://localhost/initial-thumb");
            cardImg.remove();
        });
    });

    describe("setters", () => {
        let planet;
        beforeEach(() => {
            planet = new Planet(true, {});
        });

        it("should set analyzeProject", () => {
            const func = () => {};
            planet.setAnalyzeProject(func);
            expect(planet.analyzeProject).toBe(func);
        });

        it("should set loadProjectFromData", () => {
            const func = () => {};
            planet.setLoadProjectFromData(func);
            expect(planet.loadProjectFromData).toBe(func);
        });

        it("should set planetClose", () => {
            const func = () => {};
            planet.setPlanetClose(func);
            expect(planet.planetClose).toBe(func);
        });

        it("should set loadNewProject", () => {
            const func = () => {};
            planet.setLoadNewProject(func);
            expect(planet.loadNewProject).toBe(func);
        });

        it("should set loadProjectFromFile", () => {
            const func = () => {};
            planet.setLoadProjectFromFile(func);
            expect(planet.loadProjectFromFile).toBe(func);
        });

        it("should set OnConverterLoad", () => {
            const func = () => {};
            planet.setOnConverterLoad(func);
            expect(planet.onConverterLoad).toBe(func);
        });
    });

    describe("openProjectFromPlanet", () => {
        it("should call GlobalPlanet.openGlobalProject", () => {
            const planet = new Planet(true, {});
            const mockGlobalPlanet = { openGlobalProject: jest.fn() };
            planet.GlobalPlanet = mockGlobalPlanet;
            planet.openProjectFromPlanet("id", "error");
            expect(mockGlobalPlanet.openGlobalProject).toHaveBeenCalledWith("id", "error");
        });
    });

    describe("showNewProjectConfirmation", () => {
        let planet;

        beforeEach(() => {
            planet = new Planet(true, {});
            planet.loadNewProject = jest.fn();
            global._ = jest.fn(x => x);
            window._mbPlatformColor = {
                dialogueBox: "#ffffff",
                textColor: "#000000",
                headingColor: "#000000",
                blueButton: "#0000ff",
                blueButtonText: "#ffffff",
                cancelButton: "#cccccc"
            };
        });

        afterEach(() => {
            delete global._;
            delete window._mbPlatformColor;
            const existing = document.getElementById("new-project-confirmation");
            if (existing) existing.remove();
        });

        it("should create and append overlay to body", () => {
            planet.showNewProjectConfirmation();
            const overlay = document.getElementById("new-project-confirmation");
            expect(overlay).toBeTruthy();
            expect(document.body.contains(overlay)).toBe(true);
        });

        it("should remove existing confirmation if called again", () => {
            planet.showNewProjectConfirmation();
            const firstOverlay = document.getElementById("new-project-confirmation");

            planet.showNewProjectConfirmation();
            const secondOverlay = document.getElementById("new-project-confirmation");

            expect(document.getElementById("new-project-confirmation")).toBe(secondOverlay);
            expect(firstOverlay === secondOverlay).toBe(false);
        });

        it("should call loadNewProject and remove overlay on confirm click", () => {
            planet.showNewProjectConfirmation();
            const overlay = document.getElementById("new-project-confirmation");
            const buttons = overlay.querySelectorAll("button");

            let confirmBtn;
            buttons.forEach(btn => {
                if (btn.textContent === "Confirm") confirmBtn = btn;
            });

            expect(confirmBtn).toBeTruthy();
            confirmBtn.click();

            expect(planet.loadNewProject).toHaveBeenCalled();
            expect(document.getElementById("new-project-confirmation")).toBeNull();
        });

        it("should remove overlay on cancel click", () => {
            planet.showNewProjectConfirmation();
            const overlay = document.getElementById("new-project-confirmation");
            const buttons = overlay.querySelectorAll("button");

            let cancelBtn;
            buttons.forEach(btn => {
                if (btn.textContent === "Cancel") cancelBtn = btn;
            });

            expect(cancelBtn).toBeTruthy();
            cancelBtn.click();

            expect(planet.loadNewProject).not.toHaveBeenCalled();
            expect(document.getElementById("new-project-confirmation")).toBeNull();
        });

        it("should remove overlay on background click", () => {
            planet.showNewProjectConfirmation();
            const overlay = document.getElementById("new-project-confirmation");

            const event = new MouseEvent("click", {
                bubbles: true,
                cancelable: true,
                view: window
            });
            Object.defineProperty(event, "target", { value: overlay, enumerable: true });

            overlay.dispatchEvent(event);

            expect(document.getElementById("new-project-confirmation")).toBeNull();
        });

        it("should use fallback colors if window._mbPlatformColor is undefined", () => {
            delete window._mbPlatformColor;
            planet.showNewProjectConfirmation();
            const overlay = document.getElementById("new-project-confirmation");
            expect(overlay).toBeTruthy();
        });
    });

    describe("closeButton", () => {
        let planet;

        beforeEach(() => {
            global._ = jest.fn(str => str);
            planet = new Planet(true, {});
            planet.planetClose = jest.fn();
            planet.loadNewProject = jest.fn();
            planet.loadProjectFromData = jest.fn();
            planet.ProjectStorage = {
                getCurrentProjectID: jest.fn(),
                getCurrentProjectData: jest.fn()
            };
        });

        it("should call planetClose if project ID has not changed", async () => {
            planet.oldCurrentProjectID = "same-id";
            planet.ProjectStorage.getCurrentProjectID.mockReturnValue("same-id");

            await planet.closeButton();

            expect(planet.planetClose).toHaveBeenCalled();
            expect(planet.loadNewProject).not.toHaveBeenCalled();
            expect(planet.loadProjectFromData).not.toHaveBeenCalled();
        });

        it("should call loadProjectFromData if project ID changed and project exists even if ProjectData is null", async () => {
            planet.oldCurrentProjectID = "old-id";
            planet.ProjectStorage.getCurrentProjectID.mockReturnValue("new-id");
            planet.ProjectStorage.data = {
                Projects: {
                    "new-id": { ProjectName: "New", ProjectData: null }
                }
            };
            planet.ProjectStorage.getCurrentProjectData.mockResolvedValue(null);

            await planet.closeButton();

            expect(planet.loadProjectFromData).toHaveBeenCalledWith(null);
            expect(planet.loadNewProject).not.toHaveBeenCalled();
            expect(planet.planetClose).not.toHaveBeenCalled();
        });

        it("should call loadProjectFromData if project ID changed and data exists", async () => {
            planet.oldCurrentProjectID = "old-id";
            planet.ProjectStorage.getCurrentProjectID.mockReturnValue("new-id");
            planet.ProjectStorage.data = {
                Projects: {
                    "new-id": { ProjectName: "New", ProjectData: "project-data" }
                }
            };
            planet.ProjectStorage.getCurrentProjectData.mockResolvedValue("project-data");

            await planet.closeButton();

            expect(planet.loadProjectFromData).toHaveBeenCalledWith("project-data");
            expect(planet.planetClose).not.toHaveBeenCalled();
        });

        it("should load new project and post MB_NEW_PROJECT when active project was deleted and no replacement exists", async () => {
            const parentPostMessage = jest.fn();
            global.window.parent = { postMessage: parentPostMessage };

            planet.oldCurrentProjectID = "deleted-id";
            planet.ProjectStorage.getCurrentProjectID.mockReturnValue(undefined);
            planet.ProjectStorage.getCurrentProjectData.mockResolvedValue(null);

            await planet.closeButton();

            expect(parentPostMessage).toHaveBeenCalledWith(
                { type: "MB_NEW_PROJECT" },
                window.location.origin
            );
            expect(planet.loadNewProject).toHaveBeenCalled();
            expect(planet.planetClose).not.toHaveBeenCalled();
            expect(planet.loadProjectFromData).not.toHaveBeenCalled();
        });

        it("should load new project and post MB_NEW_PROJECT when projectMissing is true even if ID has not changed", async () => {
            const parentPostMessage = jest.fn();
            global.window.parent = { postMessage: parentPostMessage };

            planet.oldCurrentProjectID = "deleted-id";
            planet.ProjectStorage.getCurrentProjectID.mockReturnValue("deleted-id");
            planet.ProjectStorage.data = {
                Projects: {}
            };
            planet.ProjectStorage.getCurrentProjectData.mockResolvedValue(null);

            await planet.closeButton();

            expect(parentPostMessage).toHaveBeenCalledWith(
                { type: "MB_NEW_PROJECT" },
                window.location.origin
            );
            expect(planet.loadNewProject).toHaveBeenCalled();
            expect(planet.planetClose).not.toHaveBeenCalled();
        });

        it("clears Git tracking via MB_NEW_PROJECT when the final tracked project is deleted", async () => {
            const ProjectStorage = require("../ProjectStorage.js");
            const storage = new ProjectStorage(planet);
            const store = {};
            storage.LocalStorage = {
                getItem: jest.fn(async k => store[k] ?? null),
                setItem: jest.fn(async (k, v) => {
                    store[k] = v;
                })
            };
            storage.fireDataLoaded();

            let currentGitRepo = "deleted-final-repo";
            let currentGitKey = "deleted-final-key";
            const parentPostMessage = jest.fn(msg => {
                if (msg && msg.type === "MB_NEW_PROJECT") {
                    currentGitRepo = null;
                    currentGitKey = null;
                }
            });
            global.window.parent = { postMessage: parentPostMessage };

            storage.data = {
                CurrentProject: "final-proj",
                Projects: {
                    "final-proj": {
                        ProjectName: "Final Project",
                        ProjectData: JSON.stringify([{ name: "start" }]),
                        GitRepoData: {
                            repoName: "deleted-final-repo",
                            hashedKey: "deleted-final-key"
                        },
                        DateLastModified: 1000
                    }
                }
            };
            planet.ProjectStorage = storage;
            planet.oldCurrentProjectID = "final-proj";

            // Delete the last remaining project
            await storage.deleteProject("final-proj");
            expect(storage.getCurrentProjectID()).toBeUndefined();
            expect(Object.keys(storage.data.Projects)).toHaveLength(0);

            // Close planet
            await planet.closeButton();

            // Verifies MB_NEW_PROJECT was posted and loadNewProject called
            expect(parentPostMessage).toHaveBeenCalledWith(
                { type: "MB_NEW_PROJECT" },
                window.location.origin
            );
            expect(planet.loadNewProject).toHaveBeenCalled();
            expect(currentGitRepo).toBeNull();
            expect(currentGitKey).toBeNull();
        });

        it("retains replacement project as current project and enters valid state when active project is deleted and replacement ProjectData is null", async () => {
            const ProjectStorage = require("../ProjectStorage.js");
            const storage = new ProjectStorage(planet);
            const store = {};
            storage.LocalStorage = {
                getItem: jest.fn(async k => store[k] ?? null),
                setItem: jest.fn(async (k, v) => {
                    store[k] = v;
                })
            };
            storage.fireDataLoaded();
            storage.data = {
                CurrentProject: "proj1",
                Projects: {
                    proj1: {
                        ProjectName: "Project 1",
                        ProjectData: JSON.stringify([{ name: "start" }]),
                        DateLastModified: 1000
                    },
                    proj2: {
                        ProjectName: "Project 2",
                        ProjectData: null,
                        DateLastModified: 500
                    }
                }
            };
            planet.ProjectStorage = storage;
            planet.oldCurrentProjectID = "proj1";

            // 1. Two local projects exist
            expect(storage.getCurrentProjectID()).toBe("proj1");
            expect(Object.keys(storage.data.Projects)).toEqual(["proj1", "proj2"]);

            // 2. The active project is deleted
            await storage.deleteProject("proj1");

            // 3. The replacement project's record exists, but ProjectData is null
            expect(storage.getCurrentProjectID()).toBe("proj2");
            expect(storage.data.Projects["proj2"]).toBeDefined();
            expect(storage.data.Projects["proj2"].ProjectData).toBeNull();

            // 4. Planet closes
            await planet.closeButton();

            // 5. Assert:
            // - Existing replacement project is retained as current project
            expect(storage.getCurrentProjectID()).toBe("proj2");
            // - No unintended extra project is created
            expect(Object.keys(storage.data.Projects)).toEqual(["proj2"]);
            // - loadNewProject is NOT called (which would have created an extra project)
            expect(planet.loadNewProject).not.toHaveBeenCalled();
            // - loadProjectFromData is called with null (to load starter workspace)
            expect(planet.loadProjectFromData).toHaveBeenCalledWith(null);
        });

        it("synchronizes Git state with replacement project when active project is deleted, preventing stale Git state in Git menu", async () => {
            const ProjectStorage = require("../ProjectStorage.js");
            const storage = new ProjectStorage(planet);
            const store = {};
            storage.LocalStorage = {
                getItem: jest.fn(async k => store[k] ?? null),
                setItem: jest.fn(async (k, v) => {
                    store[k] = v;
                })
            };
            storage.fireDataLoaded();

            const proj1Id = "proj-alpha";
            const proj2Id = "proj-beta";
            const proj1Git = { repoName: "repo-alpha", hashedKey: "key-alpha" };
            const proj2Git = { repoName: "repo-beta", hashedKey: "key-beta" };

            // Simulate the parent window Git menu initially holding project A's credentials
            let currentGitRepo = proj1Git.repoName;
            let currentGitKey = proj1Git.hashedKey;
            const parentPostMessage = jest.fn(msg => {
                if (msg && msg.type === "MB_GIT_STATE") {
                    currentGitRepo = msg.repoName || null;
                    currentGitKey = msg.hashedKey || null;
                }
            });
            global.window.parent = { postMessage: parentPostMessage };

            storage.data = {
                CurrentProject: proj1Id,
                Projects: {
                    [proj1Id]: {
                        ProjectName: "Project Alpha",
                        ProjectData: JSON.stringify([{ name: "start" }]),
                        GitRepoData: proj1Git,
                        DateLastModified: 1000
                    },
                    [proj2Id]: {
                        ProjectName: "Project Beta",
                        ProjectData: JSON.stringify([{ name: "beta" }]),
                        GitRepoData: proj2Git,
                        DateLastModified: 500
                    }
                }
            };
            planet.ProjectStorage = storage;
            planet.oldCurrentProjectID = proj1Id;

            // Delete active project A
            await storage.deleteProject(proj1Id);
            expect(storage.getCurrentProjectID()).toBe(proj2Id);

            // Close planet
            await planet.closeButton();

            // Verifies _postGitState posted project B's Git state to parent window
            expect(parentPostMessage).toHaveBeenCalledWith(
                {
                    type: "MB_GIT_STATE",
                    repoName: proj2Git.repoName,
                    hashedKey: proj2Git.hashedKey,
                    projectId: proj2Id,
                    projectName: "Project Beta"
                },
                window.location.origin
            );
            expect(parentPostMessage).not.toHaveBeenCalledWith(
                expect.objectContaining({
                    repoName: proj1Git.repoName
                }),
                window.location.origin
            );

            // Git menu receives project B's repository/key state rather than retaining project A's
            expect(currentGitRepo).toBe(proj2Git.repoName);
            expect(currentGitKey).toBe(proj2Git.hashedKey);
            expect(currentGitRepo).not.toBe(proj1Git.repoName);
        });

        it("clears Git state via _postGitState when active project with Git state is deleted and replacement project is untracked", async () => {
            const ProjectStorage = require("../ProjectStorage.js");
            const storage = new ProjectStorage(planet);
            const store = {};
            storage.LocalStorage = {
                getItem: jest.fn(async k => store[k] ?? null),
                setItem: jest.fn(async (k, v) => {
                    store[k] = v;
                })
            };
            storage.fireDataLoaded();

            const proj1Id = "proj-active";
            const proj2Id = "proj-remaining";
            const proj1Git = { repoName: "repo-active", hashedKey: "key-active" };

            // Simulate the parent window Git menu initially holding active project's credentials
            let currentGitRepo = proj1Git.repoName;
            let currentGitKey = proj1Git.hashedKey;
            const parentPostMessage = jest.fn(msg => {
                if (msg && msg.type === "MB_GIT_STATE") {
                    currentGitRepo = msg.repoName || null;
                    currentGitKey = msg.hashedKey || null;
                }
            });
            global.window.parent = { postMessage: parentPostMessage };

            storage.data = {
                CurrentProject: proj1Id,
                Projects: {
                    [proj1Id]: {
                        ProjectName: "Active Project",
                        ProjectData: JSON.stringify([{ name: "start" }]),
                        GitRepoData: proj1Git,
                        DateLastModified: 1000
                    },
                    [proj2Id]: {
                        ProjectName: "Remaining Untracked Project",
                        ProjectData: JSON.stringify([{ name: "untracked" }]),
                        GitRepoData: null,
                        DateLastModified: 500
                    }
                }
            };
            planet.ProjectStorage = storage;
            planet.oldCurrentProjectID = proj1Id;

            await storage.deleteProject(proj1Id);
            expect(storage.getCurrentProjectID()).toBe(proj2Id);

            await planet.closeButton();

            expect(parentPostMessage).toHaveBeenCalledWith(
                {
                    type: "MB_GIT_STATE",
                    repoName: "",
                    hashedKey: "",
                    projectId: proj2Id,
                    projectName: "Remaining Untracked Project"
                },
                window.location.origin
            );

            // Git menu clears active project's credentials rather than retaining them
            expect(currentGitRepo).toBeNull();
            expect(currentGitKey).toBeNull();
        });

        it("does not post replacement Git state when deleting an inactive project", async () => {
            const ProjectStorage = require("../ProjectStorage.js");
            const storage = new ProjectStorage(planet);
            const store = {};
            storage.LocalStorage = {
                getItem: jest.fn(async k => store[k] ?? null),
                setItem: jest.fn(async (k, v) => {
                    store[k] = v;
                })
            };
            storage.fireDataLoaded();

            const postGitStateSpy = jest.spyOn(planet, "_postGitState");
            const parentPostMessage = jest.fn();
            global.window.parent = { postMessage: parentPostMessage };

            const proj1Id = "proj-active";
            const proj2Id = "proj-inactive";

            storage.data = {
                CurrentProject: proj1Id,
                Projects: {
                    [proj1Id]: {
                        ProjectName: "Active Project",
                        ProjectData: JSON.stringify([{ name: "start" }]),
                        GitRepoData: { repoName: "active-repo", hashedKey: "active-key" },
                        DateLastModified: 1000
                    },
                    [proj2Id]: {
                        ProjectName: "Inactive Project",
                        ProjectData: JSON.stringify([{ name: "inactive" }]),
                        GitRepoData: { repoName: "inactive-repo", hashedKey: "inactive-key" },
                        DateLastModified: 500
                    }
                }
            };
            planet.ProjectStorage = storage;
            planet.oldCurrentProjectID = proj1Id;

            // Delete the inactive project
            await storage.deleteProject(proj2Id);
            expect(storage.getCurrentProjectID()).toBe(proj1Id);

            await planet.closeButton();

            expect(planet.planetClose).toHaveBeenCalled();
            expect(postGitStateSpy).not.toHaveBeenCalled();
            expect(parentPostMessage).not.toHaveBeenCalled();
        });
    });

    describe("init", () => {
        let planet;
        let mockStringHelper;
        let mockProjectStorage;
        let mockServerInterface;
        let mockOfflineCommitManager;
        let reconnectCallback;
        let syncCompleteCallback;
        let mockGlobalPlanet;

        beforeEach(() => {
            planet = new Planet(true, {});
            planet.prepareUserID = jest.fn();
            planet.closeButton = jest.fn();
            planet.loadProjectFromFile = jest.fn();
            planet.showNewProjectConfirmation = jest.fn();
            planet.initPlanets = jest.fn();

            mockStringHelper = { init: jest.fn() };
            mockProjectStorage = { init: jest.fn().mockResolvedValue() };
            mockServerInterface = {
                init: jest.fn(),
                getTagManifest: jest.fn(),
                attachOfflineManager: jest.fn()
            };
            mockOfflineCommitManager = {};
            reconnectCallback = null;
            syncCompleteCallback = null;
            mockGlobalPlanet = {
                init: jest.fn()
            };

            global.GlobalPlanet = jest.fn().mockReturnValue(mockGlobalPlanet);

            global.StringHelper = jest.fn().mockReturnValue(mockStringHelper);
            global.ProjectStorage = jest.fn().mockReturnValue(mockProjectStorage);
            global.ServerInterface = jest.fn().mockReturnValue(mockServerInterface);
            global.NetworkMonitor = jest.fn();
            global.OfflineCommitManager = jest.fn(
                (storage, server, onReconnect, onSyncComplete) => {
                    reconnectCallback = onReconnect;
                    syncCompleteCallback = onSyncComplete;
                    return mockOfflineCommitManager;
                }
            );

            document.body.innerHTML = `
                <button id="close-planet"></button>
                <button id="planet-open-file"></button>
                <button id="planet-new-project"></button>
            `;
        });

        afterEach(() => {
            delete global.StringHelper;
            delete global.ProjectStorage;
            delete global.ServerInterface;
            delete global.NetworkMonitor;
            delete global.OfflineCommitManager;
            delete global.GlobalPlanet;
            document.body.innerHTML = "";
        });

        it("should initialize dependencies and set up event listeners", async () => {
            await planet.init();

            expect(global.StringHelper).toHaveBeenCalledWith(planet);
            expect(mockStringHelper.init).toHaveBeenCalled();
            expect(global.ProjectStorage).toHaveBeenCalledWith(planet);
            expect(mockProjectStorage.init).toHaveBeenCalled();
            expect(planet.prepareUserID).toHaveBeenCalled();
            expect(global.ServerInterface).toHaveBeenCalledWith(planet);
            expect(mockServerInterface.init).toHaveBeenCalled();

            document.getElementById("close-planet").click();
            expect(planet.closeButton).toHaveBeenCalled();

            document.getElementById("planet-open-file").click();
            expect(planet.loadProjectFromFile).toHaveBeenCalled();

            document.getElementById("planet-new-project").click();
            expect(planet.showNewProjectConfirmation).toHaveBeenCalled();

            expect(mockServerInterface.getTagManifest).toHaveBeenCalled();
        });

        it("should call initPlanets when getTagManifest returns", async () => {
            mockServerInterface.getTagManifest.mockImplementation(cb => cb("manifest-data"));

            await planet.init();

            expect(planet.initPlanets).toHaveBeenCalledWith("manifest-data");
        });

        it.each(["MB_ONLINE_COMMIT", "MB_OFFLINE_COMMIT", "MB_OFFLINE_COMMIT_HELD"])(
            "ignores %s sent by a different same-origin window",
            async type => {
                const listener = jest.spyOn(window, "addEventListener");
                mockServerInterface.commitProject = jest.fn();
                mockProjectStorage.data = {
                    Projects: { song: { GitRepoData: { repoName: "repo" } } }
                };
                await planet.init();
                const onMessage = listener.mock.calls.find(call => call[0] === "message")[1];
                listener.mockRestore();
                const source = { postMessage: jest.fn() };
                await onMessage({
                    origin: window.location.origin,
                    source,
                    data: { type, projectId: "song", repoName: "repo" }
                });
                expect(mockServerInterface.commitProject).not.toHaveBeenCalled();
                expect(source.postMessage).not.toHaveBeenCalled();
            }
        );

        it.each([true, false])(
            "accepts an online handoff only for the selected repository (%s)",
            async matches => {
                const listener = jest.spyOn(window, "addEventListener");
                mockProjectStorage.data = {
                    Projects: {
                        project: { GitRepoData: { repoName: matches ? "chosen" : "replacement" } }
                    }
                };
                mockServerInterface.commitProject = jest.fn(
                    (id, repo, key, data, message, callback) => callback({ success: true })
                );
                await planet.init();
                const onMessage = listener.mock.calls.find(call => call[0] === "message")[1];
                listener.mockRestore();
                const source = window.parent;
                jest.spyOn(source, "postMessage").mockClear();
                await onMessage({
                    origin: window.location.origin,
                    source,
                    data: {
                        type: "MB_ONLINE_COMMIT",
                        projectId: "project",
                        repoName: "chosen",
                        requestId: "online"
                    }
                });
                if (matches) {
                    expect(mockServerInterface.commitProject.mock.calls[0][6]).toBe(false);
                } else {
                    expect(mockServerInterface.commitProject).not.toHaveBeenCalled();
                }
                expect(source.postMessage).toHaveBeenCalledWith(
                    expect.objectContaining({ requestId: "online", success: matches }),
                    window.location.origin
                );
            }
        );

        it.each([
            ["success", false],
            ["success", true],
            ["legacy held", true],
            ["callback then rejection", true],
            ["cap", false],
            ["cap", true],
            ["rejected", false],
            ["missing project", false]
        ])(
            "echoes offline save request IDs on %s with uncertainty=%s",
            async (outcome, uncertain) => {
                const saved = ["success", "legacy held", "callback then rejection"].includes(
                    outcome
                );
                const listener = jest.spyOn(window, "addEventListener");
                mockProjectStorage.getCurrentProjectID = jest.fn(() => null);
                mockServerInterface.commitProject = jest.fn(
                    (id, repo, key, data, message, callback) => {
                        if (outcome === "rejected") return Promise.reject(new Error("disk"));
                        callback(
                            saved
                                ? { success: true }
                                : {
                                      success: false,
                                      error: "OFFLINE_DRAFT_CAP_REACHED"
                                  }
                        );
                        if (outcome === "callback then rejection")
                            return Promise.reject(new Error("late failure"));
                    }
                );
                await planet.init();
                const onMessage = listener.mock.calls.find(call => call[0] === "message")[1];
                listener.mockRestore();
                const source = window.parent;
                jest.spyOn(source, "postMessage").mockClear();
                await onMessage({
                    origin: window.location.origin,
                    source,
                    data: {
                        type:
                            uncertain && outcome !== "legacy held"
                                ? "MB_OFFLINE_COMMIT_HELD"
                                : "MB_OFFLINE_COMMIT",
                        reconcileBeforeRetry: outcome === "legacy held",
                        requestId: "request-C",
                        saveOrder: 424242,
                        repoName: "repo",
                        projectId: outcome === "missing project" ? null : "project"
                    }
                });
                expect(source.postMessage).toHaveBeenCalledTimes(1);
                expect(source.postMessage).toHaveBeenCalledWith(
                    expect.objectContaining({
                        type: "MB_OFFLINE_COMMIT_RESULT",
                        requestId: "request-C",
                        success: saved,
                        ...(saved
                            ? {}
                            : {
                                  error:
                                      outcome === "cap"
                                          ? "OFFLINE_DRAFT_CAP_REACHED"
                                          : outcome === "rejected"
                                            ? "LOCAL_SAVE_FAILED"
                                            : "NO_PROJECT_ID"
                              })
                    }),
                    window.location.origin
                );
                if (outcome !== "missing project") {
                    const args = mockServerInterface.commitProject.mock.calls[0];
                    expect(args[6]).toBe(true);
                    expect(args[7]).toBe(424242);
                    expect(args[8]).toBe(uncertain);
                } else {
                    expect(mockServerInterface.commitProject).not.toHaveBeenCalled();
                }
            }
        );

        it.each([
            ["parent", "same", "repo", true],
            ["other", "same", "repo", false],
            ["parent", "foreign", "repo", false],
            ["parent", "same", "", false],
            ["parent", "same", null, false]
        ])(
            "handles gallery updates from %s/%s with repo %s",
            async (source, origin, repoName, accepted) => {
                const addListener = jest.spyOn(window, "addEventListener");
                mockServerInterface.refreshProjectGallery = jest.fn();
                let onMessage;
                try {
                    await planet.init();
                    onMessage = addListener.mock.calls.find(call => call[0] === "message")[1];
                    await onMessage({
                        origin:
                            origin === "same" ? window.location.origin : "https://foreign.example",
                        source: source === "parent" ? window.parent : {},
                        data: { type: "MB_GIT_UPDATED", repoName }
                    });
                    if (accepted) {
                        expect(mockServerInterface.refreshProjectGallery).toHaveBeenCalledTimes(1);
                        expect(mockServerInterface.refreshProjectGallery).toHaveBeenCalledWith(
                            "repo"
                        );
                    } else {
                        expect(mockServerInterface.refreshProjectGallery).not.toHaveBeenCalled();
                    }
                } finally {
                    if (onMessage) window.removeEventListener("message", onMessage);
                    addListener.mockRestore();
                }
            }
        );

        it("links a created repo to the project tracking started in", async () => {
            const addListener = jest.spyOn(window, "addEventListener");
            mockProjectStorage.getCurrentProjectID = jest.fn(() => "copy");
            mockProjectStorage.renameProject = jest.fn().mockResolvedValue();
            mockProjectStorage.addGitRepoData = jest.fn().mockResolvedValue();
            planet._postGitState = jest.fn();

            await planet.init();
            const onMessage = addListener.mock.calls.find(call => call[0] === "message")[1];
            addListener.mockRestore();

            await onMessage({
                origin: window.location.origin,
                data: {
                    type: "MB_GIT_CREATED",
                    projectId: "guitar",
                    repoName: "guitar-song",
                    hashedKey: "guitar-key",
                    displayName: "Guitar Song"
                }
            });

            expect(mockProjectStorage.renameProject).toHaveBeenCalledWith("guitar", "Guitar Song");
            expect(mockProjectStorage.addGitRepoData).toHaveBeenCalledWith(
                "guitar",
                "guitar-song",
                "",
                [],
                "guitar-key"
            );
            expect(planet._postGitState).toHaveBeenCalledWith("guitar");
        });

        it("should recover Global Planet when connectivity is restored", async () => {
            const recoverFromOffline = jest.fn().mockReturnValue(true);
            planet.GlobalPlanet = { recoverFromOffline };

            await planet.init();

            expect(global.OfflineCommitManager).toHaveBeenCalledWith(
                mockProjectStorage,
                mockServerInterface,
                expect.any(Function),
                expect.any(Function)
            );

            expect(mockServerInterface.attachOfflineManager).toHaveBeenCalledWith(
                mockOfflineCommitManager
            );

            reconnectCallback();

            expect(recoverFromOffline).toHaveBeenCalledTimes(1);
            expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(1);
        });

        it("keeps a healthy Global Planet list intact until queued changes sync", async () => {
            const refreshProjects = jest.fn();
            const recoverFromOffline = jest.fn().mockReturnValue(false);

            planet.GlobalPlanet = {
                recoverFromOffline,
                refreshProjects
            };

            await planet.init();

            planet.ConnectedToServer = true;

            reconnectCallback();

            expect(recoverFromOffline).toHaveBeenCalledTimes(1);
            expect(refreshProjects).not.toHaveBeenCalled();

            syncCompleteCallback();

            expect(refreshProjects).toHaveBeenCalledTimes(1);
            expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(1);
        });

        it("should retry the tag manifest when startup failed before Global Planet initialized", async () => {
            const offlineGlobalPlanet = {
                recoverFromOffline: jest.fn().mockReturnValue(false),
                destroy: jest.fn()
            };

            await planet.init();

            planet.ConnectedToServer = false;
            planet.GlobalPlanet = offlineGlobalPlanet;
            const publisher = { recoverFromOffline: jest.fn() };
            planet.LocalPlanet = { Publisher: publisher };

            mockServerInterface.getTagManifest.mockImplementationOnce(callback => {
                callback({
                    success: true,
                    data: { music: { TagName: "Music" } }
                });
            });

            reconnectCallback();

            expect(offlineGlobalPlanet.recoverFromOffline).toHaveBeenCalledTimes(1);

            expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(2);

            expect(planet.ConnectedToServer).toBe(true);
            expect(planet.TagsManifest).toEqual({
                music: { TagName: "Music" }
            });

            expect(publisher.recoverFromOffline).toHaveBeenCalledTimes(1);
            expect(offlineGlobalPlanet.destroy).toHaveBeenCalledTimes(1);
            expect(global.GlobalPlanet).toHaveBeenCalledWith(planet);
            expect(mockGlobalPlanet.init).toHaveBeenCalledTimes(1);
        });

        it("ignores a late startup manifest failure after reconnect succeeds", async () => {
            const callbacks = [];

            mockServerInterface.getTagManifest.mockImplementation(callback => {
                callbacks.push(callback);
            });

            planet.initPlanets.mockImplementation(data => {
                planet.ConnectedToServer = data.success;
                planet.LocalPlanet = {};
            });

            await planet.init();

            expect(callbacks).toHaveLength(1);

            // Start the reconnect request while startup is still pending.
            reconnectCallback();

            expect(callbacks).toHaveLength(2);

            const manifest = {
                success: true,
                data: { music: { TagName: "Music" } }
            };

            // Newer reconnect request succeeds first.
            callbacks[1](manifest);

            expect(planet.initPlanets).toHaveBeenCalledTimes(1);
            expect(planet.initPlanets).toHaveBeenCalledWith(manifest);
            expect(planet.ConnectedToServer).toBe(true);

            // Original startup request fails afterward.
            callbacks[0]({ success: false });

            // Stale failure must be ignored.
            expect(planet.initPlanets).toHaveBeenCalledTimes(1);
            expect(planet.ConnectedToServer).toBe(true);
        });

        it("accepts a pending startup success when the reconnect request fails", async () => {
            const callbacks = [];

            mockServerInterface.getTagManifest.mockImplementation(callback => {
                callbacks.push(callback);
            });

            planet.initPlanets.mockImplementation(data => {
                planet.ConnectedToServer = data.success;
                planet.LocalPlanet = {};
            });

            await planet.init();

            expect(callbacks).toHaveLength(1);

            // Reconnect starts another request.
            reconnectCallback();

            expect(callbacks).toHaveLength(2);

            // The reconnect request fails first.
            callbacks[1]({ success: false });

            // The original startup request succeeds later.
            const manifest = {
                success: true,
                data: { music: { TagName: "Music" } }
            };

            callbacks[0](manifest);

            expect(planet.initPlanets).toHaveBeenCalledTimes(1);
            expect(planet.initPlanets).toHaveBeenCalledWith(manifest);
            expect(planet.ConnectedToServer).toBe(true);
        });

        it("retries failed reconnect manifest requests and stops after success", async () => {
            jest.useFakeTimers();

            try {
                await planet.init();

                planet.ConnectedToServer = false;
                planet.LocalPlanet = {};
                planet.GlobalPlanet = {
                    recoverFromOffline: jest.fn().mockReturnValue(false),
                    destroy: jest.fn()
                };

                const manifest = {
                    success: true,
                    data: { music: { TagName: "Music" } }
                };

                mockServerInterface.getTagManifest
                    .mockImplementationOnce(cb => cb({ success: false }))
                    .mockImplementationOnce(cb => cb({ success: false }))
                    .mockImplementationOnce(cb => cb(manifest));

                reconnectCallback();

                expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(2);

                jest.advanceTimersByTime(2000);
                expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(3);

                jest.advanceTimersByTime(4000);
                expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(4);

                expect(planet.ConnectedToServer).toBe(true);
                expect(planet.TagsManifest).toEqual(manifest.data);

                jest.advanceTimersByTime(10000);
                expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(4);
            } finally {
                planet._finishReconnectRecovery();
                jest.useRealTimers();
            }
        });

        it("retries a failed project refresh without another online transition", async () => {
            jest.useFakeTimers();

            try {
                await planet.init();
                planet.ConnectedToServer = true;

                const recoverFromOffline = jest
                    .fn()
                    .mockReturnValueOnce(false)
                    .mockImplementationOnce(() => {
                        planet._scheduleReconnectRetry();
                        return true;
                    })
                    .mockImplementationOnce(() => {
                        planet._finishReconnectRecovery();
                        return true;
                    });

                planet.GlobalPlanet = {
                    isLoadingProjects: true,
                    recoverFromOffline,
                    refreshProjects: jest.fn()
                };

                reconnectCallback();

                expect(recoverFromOffline).toHaveBeenCalledTimes(1);
                expect(planet.GlobalPlanet.refreshProjects).not.toHaveBeenCalled();

                // A pending request fails after connectivity has returned.
                planet._scheduleReconnectRetry();

                jest.advanceTimersByTime(2000);

                expect(recoverFromOffline).toHaveBeenCalledTimes(2);

                jest.advanceTimersByTime(4000);

                expect(recoverFromOffline).toHaveBeenCalledTimes(3);

                jest.advanceTimersByTime(10000);

                expect(recoverFromOffline).toHaveBeenCalledTimes(3);
                expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(1);
            } finally {
                planet._finishReconnectRecovery();
                jest.useRealTimers();
            }
        });

        it("stops reconnect retries after the configured limit", async () => {
            jest.useFakeTimers();

            try {
                await planet.init();
                planet.ConnectedToServer = false;

                mockServerInterface.getTagManifest.mockImplementation(cb => cb({ success: false }));

                reconnectCallback();

                jest.advanceTimersByTime(2000);
                jest.advanceTimersByTime(4000);
                jest.advanceTimersByTime(20000);

                // Initial startup request + three reconnect attempts.
                expect(mockServerInterface.getTagManifest).toHaveBeenCalledTimes(4);
                expect(planet._reconnectRetriesLeft).toBe(0);
            } finally {
                planet._finishReconnectRecovery();
                jest.useRealTimers();
            }
        });
    });

    describe("initPlanets", () => {
        let planet;
        let mockConverter;
        let mockSaveInterface;
        let mockLocalPlanet;
        let mockGlobalPlanet;

        beforeEach(() => {
            planet = new Planet(true, {});
            planet.onConverterLoad = jest.fn();

            mockConverter = { init: jest.fn() };
            mockSaveInterface = { init: jest.fn() };
            mockLocalPlanet = { init: jest.fn() };
            mockGlobalPlanet = { init: jest.fn() };

            global.Converter = jest.fn().mockReturnValue(mockConverter);
            global.SaveInterface = jest.fn().mockReturnValue(mockSaveInterface);
            global.LocalPlanet = jest.fn().mockReturnValue(mockLocalPlanet);
            global.GlobalPlanet = jest.fn().mockReturnValue(mockGlobalPlanet);
        });

        afterEach(() => {
            delete global.Converter;
            delete global.SaveInterface;
            delete global.LocalPlanet;
            delete global.GlobalPlanet;
        });

        it("should initialize planets with success status", () => {
            const tags = { success: true, data: "manifest-data" };

            planet.initPlanets(tags);

            expect(planet.ConnectedToServer).toBe(true);
            expect(planet.TagsManifest).toBe("manifest-data");

            expect(global.Converter).toHaveBeenCalledWith(planet);
            expect(mockConverter.init).toHaveBeenCalled();
            expect(planet.onConverterLoad).toHaveBeenCalled();

            expect(global.SaveInterface).toHaveBeenCalledWith(planet);
            expect(mockSaveInterface.init).toHaveBeenCalled();

            expect(global.LocalPlanet).toHaveBeenCalledWith(planet);
            expect(mockLocalPlanet.init).toHaveBeenCalled();

            expect(global.GlobalPlanet).toHaveBeenCalledWith(planet);
            expect(mockGlobalPlanet.init).toHaveBeenCalled();
        });

        it("should initialize planets with failure status", () => {
            const tags = { success: false };

            planet.initPlanets(tags);

            expect(planet.ConnectedToServer).toBe(false);
            expect(planet.TagsManifest).toBeNull();

            expect(global.Converter).toHaveBeenCalled();
            expect(global.SaveInterface).toHaveBeenCalled();
            expect(global.LocalPlanet).toHaveBeenCalled();
            expect(global.GlobalPlanet).toHaveBeenCalled();
        });

        it("should show the projects if the Planet was opened before the list was ready", () => {
            console.warn = jest.fn();
            mockLocalPlanet.setCurrentProjectImage = jest.fn();
            mockLocalPlanet.updateProjects = jest.fn();
            planet.ProjectStorage = {
                getCurrentProjectID: jest.fn().mockReturnValue("project-123")
            };

            planet.open("test-image");
            expect(console.warn).toHaveBeenCalledWith("Local Planet unavailable");

            planet.initPlanets({ success: false });

            expect(mockLocalPlanet.setCurrentProjectImage).toHaveBeenCalledWith("test-image");
            expect(mockLocalPlanet.updateProjects).toHaveBeenCalledTimes(1);
            expect(planet.oldCurrentProjectID).toBe("project-123");
        });

        it("should not draw the list if the Planet was closed before the list was ready", async () => {
            console.warn = jest.fn();
            mockLocalPlanet.setCurrentProjectImage = jest.fn();
            mockLocalPlanet.updateProjects = jest.fn();
            planet.planetClose = jest.fn();
            planet.ProjectStorage = {
                getCurrentProjectID: jest.fn().mockReturnValue("project-123"),
                data: { Projects: { "project-123": {} } }
            };
            planet.oldCurrentProjectID = "project-123";

            planet.open("old-image");
            await planet.closeButton();
            planet.initPlanets({ success: false });

            expect(mockLocalPlanet.setCurrentProjectImage).not.toHaveBeenCalled();
            expect(mockLocalPlanet.updateProjects).not.toHaveBeenCalled();
        });

        it("should not use the old screenshot if a new project was opened before the list was ready", () => {
            console.warn = jest.fn();
            mockLocalPlanet.setCurrentProjectImage = jest.fn();
            mockLocalPlanet.updateProjects = jest.fn();
            planet.ProjectStorage = {
                getCurrentProjectID: jest.fn().mockReturnValue("old-project")
            };

            planet.open("old-image");
            planet.ProjectStorage.getCurrentProjectID.mockReturnValue("new-project");
            planet.initPlanets({ success: false });

            expect(mockLocalPlanet.setCurrentProjectImage).not.toHaveBeenCalled();
            expect(mockLocalPlanet.updateProjects).not.toHaveBeenCalled();
        });

        it("should not draw the list if the Planet was not opened", () => {
            mockLocalPlanet.updateProjects = jest.fn();

            planet.initPlanets({ success: true, data: "manifest-data" });

            expect(mockLocalPlanet.updateProjects).not.toHaveBeenCalled();
        });
    });

    describe("DOMContentLoaded listener", () => {
        it("should apply theme based on themePreference", () => {
            const mockGetItem = jest.fn().mockReturnValue("dark");
            Object.defineProperty(window, "localStorage", {
                value: { getItem: mockGetItem },
                writable: true
            });

            document.body.className = "light";

            document.dispatchEvent(new Event("DOMContentLoaded"));

            expect(document.body.classList.contains("dark")).toBe(true);
            expect(document.body.classList.contains("light")).toBe(false);
            expect(document.body.classList.contains("highcontrast")).toBe(false);
        });
    });

    describe("messages sent back to the parent page", () => {
        let planet;
        let mockProjectStorage;

        beforeEach(() => {
            planet = new Planet(true, {});
            planet.prepareUserID = jest.fn();
            planet.initPlanets = jest.fn();
            mockProjectStorage = {
                init: jest.fn().mockResolvedValue(),
                getCurrentProjectID: () => null
            };
            global.StringHelper = jest.fn().mockReturnValue({ init: jest.fn() });
            global.ProjectStorage = jest.fn().mockReturnValue(mockProjectStorage);
            global.ServerInterface = jest
                .fn()
                .mockReturnValue({ init: jest.fn(), getTagManifest: jest.fn() });
            document.body.innerHTML = `
                <button id="close-planet"></button>
                <button id="planet-open-file"></button>
                <button id="planet-new-project"></button>
            `;
        });

        afterEach(() => {
            delete global.StringHelper;
            delete global.ProjectStorage;
            delete global.ServerInterface;
            document.body.innerHTML = "";
        });

        it("replies to the parent page's own origin instead of any origin", async () => {
            const addListener = jest.spyOn(window, "addEventListener");
            await planet.init();
            const onMessage = addListener.mock.calls.filter(c => c[0] === "message").pop()[1];
            addListener.mockRestore();
            const source = { postMessage: jest.fn() };

            await onMessage({
                data: { type: "MB_GET_LOCAL_HISTORY" },
                origin: window.location.origin,
                source
            });

            expect(source.postMessage).toHaveBeenCalledWith(
                expect.objectContaining({ type: "MB_LOCAL_HISTORY_RESULT" }),
                window.location.origin
            );
            expect(source.postMessage).not.toHaveBeenCalledWith(expect.anything(), "*");
        });
    });
});
