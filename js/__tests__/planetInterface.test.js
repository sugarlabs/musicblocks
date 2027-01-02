/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

const PlanetInterface = require("../planetInterface");
const { PubSub } = require("../pubsub");
global.platformColor = {
    header: "#8bc34a"
};
global._THIS_IS_MUSIC_BLOCKS_ = {};
global.doSVG = jest.fn();
global.pubsub = new PubSub();

const mockActivity = {
    hideSearchWidget: jest.fn(),
    prepSearchWidget: jest.fn(),
    sendAllToTrash: jest.fn(),
    refreshCanvas: jest.fn(),
    justLoadStart: jest.fn(),
    doLoadAnimation: jest.fn(),
    textMsg: jest.fn(),
    errorMsg: jest.fn(),
    stage: { enableDOMEvents: jest.fn(), update: jest.fn() },
    blocks: {
        loadNewBlocks: jest.fn(),
        isLoading: jest.fn(() => false),
        runAfterLoad: jest.fn(),
        palettes: { _hideMenus: jest.fn() },
        trashStacks: []
    },
    logo: { doStopTurtles: jest.fn() },
    canvas: {},
    turtles: {},
    loading: false,
    prepareExport: jest.fn(),
    _allClear: jest.fn(),
    artworkRevision: 0
};

document.body.innerHTML = `
  <div id="helpElem"></div>
  <div class="canvasHolder"></div>
  <div id="canvas"></div>
  <meta id="theme-color">
  <div id="toolbars"></div>
  <div id="palette"></div>
  <div id="buttoncontainerBOTTOM"></div>
  <div id="buttoncontainerTOP"></div>
  <canvas id="overlayCanvas"></canvas>
  <iframe id="planet-iframe"></iframe>
  <input id="myOpenFile" type="file">
`;

const docById = jest.fn(id => document.getElementById(id));
global.docById = docById;

beforeAll(() => {
    mockCanvas = {
        click: jest.fn()
    };
    window.widgetWindows = {
        hideAllWindows: jest.fn(),
        showWindows: jest.fn()
    };
    window.scroll = jest.fn();
});

describe("PlanetInterface", () => {
    let planetInterface;

    beforeEach(() => {
        planetInterface = new PlanetInterface(mockActivity);
        mockActivity.errorMsg.mockClear();
        mockActivity.artworkRevision = 0;
    });

    afterEach(() => {
        global.docById = docById;
    });

    test("hideMusicBlocks hides relevant elements and disables DOM events", () => {
        planetInterface.hideMusicBlocks();

        expect(mockActivity.hideSearchWidget).toHaveBeenCalled();
        expect(mockActivity.logo.doStopTurtles).toHaveBeenCalled();
        expect(docById("helpElem").style.visibility).toBe("hidden");
        expect(document.querySelector(".canvasHolder").classList.contains("hide")).toBe(true);
        expect(document.querySelector("#canvas").style.display).toBe("none");
        expect(document.querySelector("#theme-color").content).toBe("#8bc34a");
    });

    test("showMusicBlocks shows relevant elements and enables DOM events", () => {
        mockActivity.planet = { getCurrentProjectName: jest.fn(() => "Test Project") };

        planetInterface.showMusicBlocks();

        expect(document.title).toBe("Test Project");
        expect(docById("toolbars").style.display).toBe("block");
        expect(docById("palette").style.display).toBe("block");
        expect(mockActivity.prepSearchWidget).toHaveBeenCalled();
        expect(document.querySelector(".canvasHolder").classList.contains("hide")).toBe(false);
        expect(document.querySelector("#canvas").style.display).toBe("");
    });

    test("showMusicBlocks synchronizes toolbar height when activity.toolbar is present", () => {
        mockActivity.planet = { getCurrentProjectName: jest.fn(() => "Test Project") };
        mockActivity.toolbar = { syncToolbarHeight: jest.fn() };

        planetInterface.showMusicBlocks();

        expect(mockActivity.toolbar.syncToolbarHeight).toHaveBeenCalled();
        delete mockActivity.toolbar;
    });

    test("hidePlanet hides the planet interface", () => {
        planetInterface.iframe = document.querySelector("#planet-iframe");
        planetInterface.hidePlanet();
        expect(planetInterface.iframe.style.display).toBe("none");
    });

    test("openPlanet calls saveLocally, hideMusicBlocks, and showPlanet", () => {
        planetInterface.planet = { ProjectStorage: {}, open: jest.fn() };
        jest.spyOn(planetInterface, "saveLocally").mockImplementation(() => {});
        jest.spyOn(planetInterface, "hideMusicBlocks").mockImplementation(() => {});
        jest.spyOn(planetInterface, "showPlanet").mockImplementation(() => {});
        planetInterface.openPlanet();
        expect(planetInterface.saveLocally).toHaveBeenCalledWith({ forceThumbnail: true });
        expect(planetInterface.hideMusicBlocks).toHaveBeenCalled();
        expect(planetInterface.showPlanet).toHaveBeenCalled();
    });

    test("openPlanet: does not crash when Planet backend is unavailable", () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        planetInterface.planet = null;
        jest.spyOn(planetInterface, "saveLocally");
        jest.spyOn(planetInterface, "hideMusicBlocks");
        jest.spyOn(planetInterface, "showPlanet");

        expect(() => planetInterface.openPlanet()).not.toThrow();
        expect(planetInterface.saveLocally).not.toHaveBeenCalled();
        expect(planetInterface.hideMusicBlocks).not.toHaveBeenCalled();
        expect(planetInterface.showPlanet).not.toHaveBeenCalled();
        expect(errorSpy).toHaveBeenCalledWith(
            "[PlanetInterface] openPlanet called before Planet is ready."
        );
        errorSpy.mockRestore();
    });

    test("closePlanet calls hidePlanet and showMusicBlocks", () => {
        jest.spyOn(planetInterface, "hidePlanet").mockImplementation(() => {});
        jest.spyOn(planetInterface, "showMusicBlocks").mockImplementation(() => {});
        planetInterface.closePlanet();
        expect(planetInterface.hidePlanet).toHaveBeenCalled();
        expect(planetInterface.showMusicBlocks).toHaveBeenCalled();
    });

    test("newProject calls closePlanet, initialiseNewProject, justLoadStart, and saveLocally", () => {
        jest.spyOn(planetInterface, "closePlanet").mockImplementation(() => {});
        jest.spyOn(planetInterface, "initialiseNewProject").mockImplementation(() => {});
        jest.spyOn(planetInterface, "saveLocally").mockImplementation(() => {});
        planetInterface.newProject();
        expect(planetInterface.closePlanet).toHaveBeenCalled();
        expect(planetInterface.initialiseNewProject).toHaveBeenCalled();
        expect(mockActivity.justLoadStart).toHaveBeenCalled();
        expect(planetInterface.saveLocally).toHaveBeenCalled();
    });
    test("onConverterLoad sets window.Converter", () => {
        planetInterface.planet = { Converter: "mockConverter" };
        planetInterface.onConverterLoad();
        expect(window.Converter).toBe("mockConverter");
    });

    test("getCurrentProjectName returns name from ProjectStorage", () => {
        planetInterface.planet = {
            ProjectStorage: { getCurrentProjectName: jest.fn(() => "ProjectX") }
        };
        expect(planetInterface.getCurrentProjectName()).toBe("ProjectX");
    });

    test("getCurrentProjectID returns the id from ProjectStorage, or undefined before it loads", () => {
        planetInterface.planet = undefined;
        expect(planetInterface.getCurrentProjectID()).toBeUndefined();
        planetInterface.planet = {
            ProjectStorage: { getCurrentProjectID: jest.fn(() => "1234") }
        };
        expect(planetInterface.getCurrentProjectID()).toBe("1234");
    });

    describe("getCurrentGitRepoData", () => {
        const useProjects = (current, projects) => {
            planetInterface.planet = {
                ProjectStorage: {
                    getCurrentProjectID: jest.fn(() => current),
                    data: { Projects: projects }
                }
            };
        };

        afterEach(() => localStorage.clear());

        test("returns the repo linked to the current project", () => {
            useProjects("guitar", {
                guitar: {
                    ProjectName: "Guitar Song",
                    GitRepoData: { repoName: "guitar-song", hashedKey: "guitar-key" }
                },
                drums: {
                    ProjectName: "Drum Beat",
                    GitRepoData: { repoName: "drum-beat", hashedKey: "drum-key" }
                }
            });

            expect(planetInterface.getCurrentGitRepoData()).toEqual({
                projectId: "guitar",
                repoName: "guitar-song",
                hashedKey: "guitar-key",
                displayName: "Guitar Song",
                remixedFrom: null
            });
        });

        test("falls back to the key stored for the repo", () => {
            localStorage.setItem("mb_git_key_guitar-song", "stored-key");
            useProjects("guitar", {
                guitar: { ProjectName: "Guitar Song", GitRepoData: { repoName: "guitar-song" } }
            });

            expect(planetInterface.getCurrentGitRepoData().hashedKey).toBe("stored-key");
        });

        test("reports no repo for an untracked copy", () => {
            localStorage.setItem("mbGitRepoName", "guitar-song");
            useProjects("copy", {
                guitar: {
                    ProjectName: "Guitar Song",
                    GitRepoData: { repoName: "guitar-song", hashedKey: "guitar-key" }
                },
                copy: { ProjectName: "Guitar Song (Copy)", GitRepoData: null }
            });

            expect(planetInterface.getCurrentGitRepoData()).toEqual({
                projectId: "copy",
                repoName: "",
                hashedKey: "",
                displayName: "Guitar Song (Copy)",
                remixedFrom: null
            });
        });

        test("returns the project a remix was made from", () => {
            useProjects("remix", {
                remix: {
                    ProjectName: "Remix of Guitar Song",
                    GitRepoData: { repoName: "remix-of-guitar-song", hashedKey: "remix-key" },
                    RemixedFrom: { repoName: "guitar-song", projectName: "Guitar Song" }
                }
            });

            expect(planetInterface.getCurrentGitRepoData().remixedFrom).toEqual({
                repoName: "guitar-song",
                projectName: "Guitar Song"
            });
        });

        test("returns null before Planet storage is ready", () => {
            planetInterface.planet = null;
            expect(planetInterface.getCurrentGitRepoData()).toBeNull();
        });

        test("returns null while the project table is not loaded", () => {
            useProjects("guitar", undefined);
            expect(planetInterface.getCurrentGitRepoData()).toBeNull();
        });
    });

    test("initialiseNewProject should reset project state", () => {
        planetInterface.planet = {
            ProjectStorage: { initialiseNewProject: jest.fn().mockResolvedValue() }
        };
        planetInterface.initialiseNewProject("New Name");
        expect(planetInterface.planet.ProjectStorage.initialiseNewProject).toHaveBeenCalledWith(
            "New Name"
        );
        expect(mockActivity.sendAllToTrash).toHaveBeenCalled();
        expect(mockActivity.refreshCanvas).toHaveBeenCalled();
        expect(mockActivity.blocks.trashStacks).toEqual([]);
    });

    test("initialiseNewProject returns early when Planet storage is unavailable", () => {
        planetInterface.planet = null;

        expect(() => planetInterface.initialiseNewProject("New Name")).not.toThrow();
        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.refreshCanvas).not.toHaveBeenCalled();
    });

    test("initialiseNewProject can leave workspace clearing to an import", () => {
        planetInterface.planet = {
            ProjectStorage: { initialiseNewProject: jest.fn().mockResolvedValue() }
        };

        planetInterface.initialiseNewProject("Imported Project", false);

        expect(planetInterface.planet.ProjectStorage.initialiseNewProject).toHaveBeenCalledWith(
            "Imported Project"
        );
        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.refreshCanvas).not.toHaveBeenCalled();
        expect(mockActivity.blocks.trashStacks).toEqual([]);
    });

    test.each([
        ["Imported Project", false, "Imported Project"],
        [undefined, true, "My Project"]
    ])(
        "initialiseNewProject refreshes the title after initializing %s (#9716)",
        async (name, clearWorkspace, storedName) => {
            let finishInitialization;
            const initialization = new Promise(resolve => {
                finishInitialization = resolve;
            });
            planetInterface.planet = {
                ProjectStorage: {
                    initialiseNewProject: jest.fn(() => initialization),
                    getCurrentProjectName: jest.fn(() => storedName)
                }
            };
            document.title = "Previous Project";

            const result = planetInterface.initialiseNewProject(name, clearWorkspace);
            expect(document.title).toBe("Previous Project");
            finishInitialization("new-project-id");

            await expect(result).resolves.toBe("new-project-id");
            expect(document.title).toBe(storedName);
        }
    );

    test("initialiseNewProject preserves the title and rejection when initialization fails", async () => {
        const error = new Error("Could not save project");
        planetInterface.planet = {
            ProjectStorage: {
                initialiseNewProject: jest.fn().mockRejectedValue(error),
                getCurrentProjectName: jest.fn(() => "Unsaved Project")
            }
        };
        document.title = "Previous Project";

        await expect(planetInterface.initialiseNewProject("Unsaved Project", false)).rejects.toBe(
            error
        );
        expect(document.title).toBe("Previous Project");
        expect(planetInterface.planet.ProjectStorage.getCurrentProjectName).not.toHaveBeenCalled();
    });

    // Regression test for #7350: when running from file:///index.html,
    // planet.planet is null so getCurrentProjectName() must return ""
    // to prevent _afterDelete from entering the Planet branch.
    test("getCurrentProjectName returns empty string when inner Planet is null (#7350)", () => {
        planetInterface.planet = null;
        expect(planetInterface.getCurrentProjectName()).toBe("");
    });

    test("loadProjectFromData: default merge=false", () => {
        planetInterface.iframe = { style: { display: "block" } };
        mockActivity.blocks.loadNewBlocks.mockClear();

        planetInterface.getCurrentProjectName = jest.fn(() => "foo");
        planetInterface.loadProjectFromData(JSON.stringify({ whatever: 1 }));
        expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(mockActivity.textMsg).toHaveBeenCalledWith("foo");
        expect(mockActivity.loading).toBe(false);
        expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith({ whatever: 1 }, false);
        expect(document.body.style.cursor).toBe("default");
    });

    test("loadProjectFromData defers project replacement while blocks are loading", () => {
        planetInterface.closePlanet = jest.fn();

        mockActivity.sendAllToTrash.mockClear();
        mockActivity.blocks.loadNewBlocks.mockClear();
        mockActivity.blocks.runAfterLoad.mockClear();

        mockActivity.blocks.isLoading.mockReturnValueOnce(true);

        planetInterface.loadProjectFromData(JSON.stringify({ whatever: 1 }), false);

        expect(mockActivity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);

        expect(planetInterface.closePlanet).not.toHaveBeenCalled();
        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();

        const [replaceAfterLoad] = mockActivity.blocks.runAfterLoad.mock.calls[0];
        replaceAfterLoad();

        expect(planetInterface.closePlanet).toHaveBeenCalledTimes(1);
        expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith({ whatever: 1 }, false);
    });

    test("loadProjectFromData reports failure when a deferred active load fails", () => {
        planetInterface.closePlanet = jest.fn();

        mockActivity.sendAllToTrash.mockClear();
        mockActivity.blocks.loadNewBlocks.mockClear();
        mockActivity.blocks.runAfterLoad.mockClear();
        mockActivity.errorMsg.mockClear();

        mockActivity.blocks.isLoading.mockReturnValueOnce(true);

        planetInterface.loadProjectFromData(JSON.stringify({ whatever: 1 }), false);

        expect(mockActivity.blocks.runAfterLoad).toHaveBeenCalledTimes(1);
        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();

        const loadError = new Error("active project load failed");

        const [, failAfterLoad] = mockActivity.blocks.runAfterLoad.mock.calls[0];

        failAfterLoad(loadError);

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(loadError);
        expect(planetInterface.closePlanet).not.toHaveBeenCalled();
        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
    });

    test("loadProjectFromData keeps the retained trash", () => {
        planetInterface.closePlanet = jest.fn();
        mockActivity.blocks.trashStacks = ["3", "7"];

        planetInterface.loadProjectFromData(JSON.stringify([]));

        expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(mockActivity.blocks.trashStacks).toEqual(["3", "7"]);
    });

    test("loadProjectFromData keeps the trash history when merging", () => {
        planetInterface.closePlanet = jest.fn();
        mockActivity.blocks.trashStacks = ["3"];

        planetInterface.loadProjectFromData(JSON.stringify([]), true);

        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.blocks.trashStacks).toEqual(["3"]);
    });

    test("loadProjectFromData tells the loader it is merging", () => {
        planetInterface.closePlanet = jest.fn();
        mockActivity.blocks.loadNewBlocks.mockClear();

        planetInterface.loadProjectFromData(JSON.stringify({ whatever: 1 }), true);

        expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith({ whatever: 1 }, true);
    });

    test("loadProjectFromFile focuses, clicks, scrolls", () => {
        const input = document.getElementById("myOpenFile");
        input.focus = jest.fn();
        input.click = jest.fn();

        planetInterface.loadProjectFromFile();

        expect(input.focus).toHaveBeenCalled();
        expect(input.click).toHaveBeenCalled();
        expect(window.scroll).toHaveBeenCalledWith(0, 0);
    });

    test("saveLocally: svgData empty → saveLocally(data, undefined)", () => {
        doSVG.mockReturnValue("");
        const D = { x: 1 };
        mockActivity.prepareExport.mockReturnValue(D);
        mockActivity.stage.update.mockClear();

        planetInterface.planet = { ProjectStorage: { saveLocally: jest.fn() } };

        return planetInterface.saveLocally().then(() => {
            expect(mockActivity.stage.update).toHaveBeenCalled();
            expect(planetInterface.planet.ProjectStorage.saveLocally).toHaveBeenCalledWith(
                D,
                undefined
            );
        });
    });

    test("saveLocally waits for a project load to finish instead of saving part of it", async () => {
        const saveLocally = jest.fn().mockResolvedValue();
        planetInterface.planet = {
            ProjectStorage: { saveLocally, getCurrentProjectID: () => "B" }
        };
        mockActivity.prepareExport.mockClear();
        mockActivity.blocks.runAfterLoad.mockClear();
        mockActivity.blocks.isLoading.mockReturnValueOnce(true);

        await expect(planetInterface.saveLocally()).resolves.toBeNull();

        expect(mockActivity.prepareExport).not.toHaveBeenCalled();
        expect(saveLocally).not.toHaveBeenCalled();
        expect(mockActivity.blocks.runAfterLoad).toHaveBeenCalledWith(planetInterface.saveLocally);

        const [saveAfterLoad] = mockActivity.blocks.runAfterLoad.mock.calls[0];
        doSVG.mockReturnValue("");
        mockActivity.prepareExport.mockReturnValue("[full project]");
        await saveAfterLoad();

        expect(saveLocally).toHaveBeenCalledWith("[full project]", undefined, "B");
    });

    test("saveLocally handles unavailable Planet storage according to its failure option", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        planetInterface.planet = null;

        await expect(planetInterface.saveLocally()).resolves.toBeNull();
        await expect(
            planetInterface.saveLocally({ rejectOnProjectSaveError: true })
        ).rejects.toThrow("[PlanetInterface] saveLocally called before Planet storage is ready.");
        expect(errorSpy).toHaveBeenCalledWith(
            "[PlanetInterface] saveLocally called before Planet storage is ready."
        );
        errorSpy.mockRestore();
    });

    test("saveLocally returns null and skips saving when Planet iframe is open", async () => {
        const saveLocally = jest.fn().mockResolvedValue();
        planetInterface.planet = {
            ProjectStorage: { saveLocally, getCurrentProjectID: () => "proj1" }
        };
        planetInterface.iframe = { style: { display: "block" } };

        const result = await planetInterface.saveLocally();
        expect(result).toBeNull();
        expect(saveLocally).not.toHaveBeenCalled();
    });

    test("saveLocally resumes saving normally once Planet iframe is closed", async () => {
        doSVG.mockReturnValue("");
        const D = { x: 1 };
        mockActivity.prepareExport.mockReturnValue(D);
        const saveLocally = jest.fn().mockResolvedValue();
        planetInterface.planet = {
            ProjectStorage: { saveLocally, getCurrentProjectID: () => "proj1" }
        };
        planetInterface.iframe = { style: { display: "none" } };

        await planetInterface.saveLocally();
        expect(saveLocally).toHaveBeenCalledWith(D, undefined, "proj1");
    });

    test("Test 2 — Missing SVG: saveLocally with svgData='' preserves existing thumbnail in projectStorage", async () => {
        doSVG.mockReturnValue("");
        const D = { blocks: ["edited-notes"] };
        mockActivity.prepareExport.mockReturnValue(D);
        const saveLocally = jest.fn().mockResolvedValue();
        planetInterface.planet = {
            ProjectStorage: {
                saveLocally,
                getCurrentProjectID: () => "projB",
                data: {
                    Projects: {
                        projB: {
                            ProjectName: "heylooo",
                            ProjectData: { blocks: ["old-notes"] },
                            ProjectImage: "existing-turtle-thumbnail"
                        }
                    }
                }
            }
        };
        planetInterface.iframe = { style: { display: "none" } };

        await planetInterface.saveLocally();
        expect(saveLocally).toHaveBeenCalledWith(D, undefined, "projB");
    });

    test("Test 12 — Pencil/edit UI regression: editing project B without turtle graphics preserves both thumbnails on return to Planet", async () => {
        const storageData = {
            CurrentProject: "projA",
            Projects: {
                projA: {
                    ProjectName: "My Project",
                    ProjectData: { blocks: ["project-A-blocks"] },
                    ProjectImage: "thumbnail-A"
                },
                projB: {
                    ProjectName: "heylooo",
                    ProjectData: { blocks: ["project-B-blocks"] },
                    ProjectImage: "thumbnail-B"
                }
            }
        };

        const mockPlanet = {
            ProjectStorage: {
                data: storageData,
                getCurrentProjectID: () => storageData.CurrentProject,
                getCurrentProjectImage: () =>
                    storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
                saveLocally: jest.fn(async (data, image, id) => {
                    const target = id ?? storageData.CurrentProject;
                    if (!storageData.Projects[target]) return;
                    if (data !== undefined) storageData.Projects[target].ProjectData = data;
                    if (image !== undefined) storageData.Projects[target].ProjectImage = image;
                })
            },
            open: jest.fn()
        };

        const localTabClickSpy = jest.fn();
        planetInterface.planet = mockPlanet;
        planetInterface.iframe = {
            style: { display: "none", zIndex: "0" },
            contentWindow: {
                document: {
                    getElementById: jest.fn(id =>
                        id === "local-tab" ? { click: localTabClickSpy } : null
                    )
                }
            }
        };

        // 1. User opens Project B (heylooo) through edit/pencil action
        storageData.CurrentProject = "projB";

        // 2. User rearranges blocks (no turtle graphics, svgData is empty)
        doSVG.mockReturnValue("");
        const updatedBlocksB = { blocks: ["project-B-modified-blocks"] };
        mockActivity.prepareExport.mockReturnValue(updatedBlocksB);

        const buffer = new ArrayBuffer(4 * 4 * 4); // all 0 (transparent)
        const transparentCanvas = {
            width: 4,
            height: 4,
            getContext: () => ({
                getImageData: () => ({ data: new Uint8ClampedArray(buffer) })
            }),
            toDataURL: () => "data:image/png;base64,transparentStub"
        };
        const origDocById = global.docById;
        global.docById = jest.fn(id => (id === "overlayCanvas" ? transparentCanvas : null));

        try {
            // 3. User saves and re-opens Planet (showPlanet)
            await planetInterface.saveLocally();
            planetInterface.showPlanet();

            // 4. Invariant: planet.open must be called with null, NEVER a transparent overlay
            expect(mockPlanet.open).toHaveBeenCalledWith(null);
            expect(localTabClickSpy).toHaveBeenCalled();

            // 5. Invariant: Project B's thumbnail remains thumbnail-B and data is updated
            expect(storageData.Projects["projB"].ProjectData).toEqual(updatedBlocksB);
            expect(storageData.Projects["projB"].ProjectImage).toBe("thumbnail-B");

            // 6. Invariant: Project A's thumbnail remains thumbnail-A and is not swapped
            expect(storageData.Projects["projA"].ProjectImage).toBe("thumbnail-A");
        } finally {
            global.docById = origDocById;
        }
    });

    test("saveLocally: pending thumbnail callback executing after Planet opens, active project is deleted, and Planet closes does not overwrite replacement project or recreate deleted project", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["stale-snapshot"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "NEW_BITMAP_URL" };
                }
            }
        };

        const storageData = {
            CurrentProject: "proj1",
            Projects: {
                proj1: {
                    ProjectName: "Active Song",
                    ProjectData: { blocks: ["active-blocks"] },
                    ProjectImage: "img-A"
                },
                proj2: {
                    ProjectName: "Replacement Song",
                    ProjectData: { blocks: ["replacement-blocks"] },
                    ProjectImage: "img-B"
                }
            }
        };

        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectImage: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
            saveLocally: jest.fn(async (data, image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectData = data;
                storageData.Projects[target].ProjectImage = image;
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Begin saving workspace data for active project (proj1) and hold thumbnail callback
        await planetInterface.saveLocally();

        // 2. Open Planet and delete active project
        planetInterface.iframe.style.display = "block";
        delete storageData.Projects["proj1"];

        // 3. Select or transition to replacement project (proj2)
        storageData.CurrentProject = "proj2";

        // 4. Close Planet before the pending thumbnail callback executes
        planetInterface.iframe.style.display = "none";

        // 5. Resolve the pending callback
        expect(pendingImage).toBeDefined();
        pendingImage.onload();
        await Promise.resolve();

        // 6. Verify that replacement project's data, name, image, and identity are NOT overwritten
        expect(storageData.CurrentProject).toBe("proj2");
        expect(storageData.Projects["proj2"].ProjectName).toBe("Replacement Song");
        expect(storageData.Projects["proj2"].ProjectData).toEqual({
            blocks: ["replacement-blocks"]
        });
        expect(storageData.Projects["proj2"].ProjectImage).toBe("img-B");

        // 7. Verify deleted project has NOT been recreated and no unintended project created
        expect(storageData.Projects["proj1"]).toBeUndefined();
        expect(Object.keys(storageData.Projects)).toEqual(["proj2"]);
    });

    test("saveLocally: pending thumbnail callback executing after Planet opens, project is switched, and Planet closes does not overwrite switched project", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["proj1-stale-blocks"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "NEW_BITMAP_URL" };
                }
            }
        };

        const storageData = {
            CurrentProject: "proj1",
            Projects: {
                proj1: {
                    ProjectName: "Song 1",
                    ProjectData: { blocks: ["proj1-blocks"] },
                    ProjectImage: "img-1"
                },
                proj2: {
                    ProjectName: "Song 2",
                    ProjectData: { blocks: ["proj2-blocks"] },
                    ProjectImage: "img-2"
                }
            }
        };

        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectImage: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
            saveLocally: jest.fn(async (data, image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectData = data;
                storageData.Projects[target].ProjectImage = image;
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Begin save for proj1
        await planetInterface.saveLocally();

        // 2. Open Planet, switch to proj2, close Planet
        planetInterface.iframe.style.display = "block";
        storageData.CurrentProject = "proj2";
        planetInterface.iframe.style.display = "none";

        // 3. Resolve pending callback from proj1 save
        pendingImage.onload();
        await Promise.resolve();

        // 4. Verify proj2 has not been overwritten by proj1's stale snapshot
        expect(storageData.CurrentProject).toBe("proj2");
        expect(storageData.Projects["proj2"].ProjectData).toEqual({ blocks: ["proj2-blocks"] });
        expect(storageData.Projects["proj2"].ProjectImage).toBe("img-2");
    });

    test("saveLocally: delayed thumbnail callback from older snapshot A does not overwrite newer snapshot B on the same project", async () => {
        doSVG.mockReturnValue("<svg>thumbnail-A</svg>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["snapshot-A"] });
        global.base64Encode = jest.fn(s => s);

        const pendingImages = [];
        global.Image = class {
            constructor() {
                pendingImages.push(this);
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                constructor() {}
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = {
                        getCacheDataURL: () => "THUMBNAIL_URL_A"
                    };
                }
            }
        };

        const storageData = {
            CurrentProject: "proj1",
            Projects: {
                proj1: {
                    ProjectName: "My Project",
                    ProjectData: { blocks: ["snapshot-orig"] },
                    ProjectImage: "img-orig"
                }
            }
        };

        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectImage: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
            saveLocally: jest.fn(async (data, image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                if (data !== undefined) {
                    storageData.Projects[target].ProjectData = data;
                }
                storageData.Projects[target].ProjectImage = image;
            }),
            saveThumbnail: jest.fn(async (image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectImage = image;
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Start saving project proj1, capturing workspace data snapshot A
        await planetInterface.saveLocally();
        expect(storageData.Projects["proj1"].ProjectData).toEqual({ blocks: ["snapshot-A"] });
        expect(pendingImages.length).toBe(1);
        const olderImageCallbackA = pendingImages[0];

        // 2. Initial save completed, thumbnail callback A is deferred.
        // 3. Make a subsequent legitimate save of newer workspace data snapshot B to proj1
        mockActivity.prepareExport.mockReturnValue({ blocks: ["snapshot-B"] });
        doSVG.mockReturnValue("<svg>thumbnail-B</svg>");
        await planetInterface.saveLocally();
        expect(storageData.Projects["proj1"].ProjectData).toEqual({ blocks: ["snapshot-B"] });

        // 4. Resolve the older thumbnail callback from snapshot A
        olderImageCallbackA.onload();
        await Promise.resolve();

        // 5. Inspect project data: snapshot B must NOT be replaced with stale snapshot A
        expect(storageData.Projects["proj1"].ProjectData).toEqual({ blocks: ["snapshot-B"] });
        expect(storageData.Projects["proj1"].ProjectImage).toBe("THUMBNAIL_URL_A");
        expect(realStorage.saveThumbnail).toHaveBeenCalledWith("THUMBNAIL_URL_A", "proj1");
    });

    test("saveLocally: delayed thumbnail callback for proj1 executing after user switches to proj2 does not corrupt either project", async () => {
        doSVG.mockReturnValue("<svg>thumbnail-1</svg>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["proj1-blocks"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "THUMBNAIL_1_URL" };
                }
            }
        };

        const storageData = {
            CurrentProject: "proj1",
            Projects: {
                proj1: {
                    ProjectName: "Song 1",
                    ProjectData: { blocks: ["proj1-blocks"] },
                    ProjectImage: "img-1-old"
                },
                proj2: {
                    ProjectName: "Song 2",
                    ProjectData: { blocks: ["proj2-blocks"] },
                    ProjectImage: "img-2"
                }
            }
        };

        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectImage: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
            saveLocally: jest.fn(async (data, image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                if (data !== undefined) {
                    storageData.Projects[target].ProjectData = data;
                }
                storageData.Projects[target].ProjectImage = image;
            }),
            saveThumbnail: jest.fn(async (image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectImage = image;
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Begin save for proj1
        await planetInterface.saveLocally();

        // 2. Switch to proj2
        storageData.CurrentProject = "proj2";

        // 3. Resolve pending callback from proj1 save
        pendingImage.onload();
        await Promise.resolve();

        // 4. Verify proj1 received its thumbnail without corrupting proj2 or proj1 data
        expect(storageData.CurrentProject).toBe("proj2");
        expect(storageData.Projects["proj1"].ProjectData).toEqual({ blocks: ["proj1-blocks"] });
        expect(storageData.Projects["proj1"].ProjectImage).toBe("THUMBNAIL_1_URL");
        expect(storageData.Projects["proj2"].ProjectData).toEqual({ blocks: ["proj2-blocks"] });
        expect(storageData.Projects["proj2"].ProjectImage).toBe("img-2");
    });

    test("Check B: initial workspace save with no CurrentProject reliably captures projectId so delayed thumbnail does not corrupt switched project", async () => {
        doSVG.mockReturnValue("<svg>initial-thumbnail</svg>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["initial-project-data"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "RENDERED_INITIAL_THUMB" };
                }
            }
        };

        const storageData = {
            CurrentProject: undefined,
            Projects: {}
        };

        let resolveInit;
        const initPromise = new Promise(resolve => {
            resolveInit = resolve;
        });

        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectImage: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
            saveLocally: jest.fn(async (data, image, id) => {
                if (id !== undefined) {
                    if (!storageData.Projects[id]) return;
                    storageData.Projects[id].ProjectData = data;
                    storageData.Projects[id].ProjectImage = image;
                    return;
                }
                // Simulate asynchronous initialiseNewProject()
                await initPromise;
                const newId = "proj-initial-123";
                storageData.CurrentProject = newId;
                storageData.Projects[newId] = {
                    ProjectName: "My Song",
                    ProjectData: data,
                    ProjectImage: image,
                    DateLastModified: 1000
                };
            }),
            saveThumbnail: jest.fn(async (image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectImage = image;
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Start first workspace save (starts with CurrentProject === undefined)
        const firstSavePromise = planetInterface.saveLocally();

        // 2. Control asynchronous initialization and thumbnail generation
        expect(pendingImage).toBeDefined();

        // 3. Allow project creation to complete
        resolveInit();
        await firstSavePromise;

        // Verify initial save completed and created the project
        expect(storageData.CurrentProject).toBe("proj-initial-123");
        expect(storageData.Projects["proj-initial-123"].ProjectData).toEqual({
            blocks: ["initial-project-data"]
        });

        // 4. Exercise a project switch before thumbnail callback resolves
        storageData.Projects["proj-other-456"] = {
            ProjectName: "Other Song",
            ProjectData: { blocks: ["other-data"] },
            ProjectImage: "other-image",
            DateLastModified: 2000
        };
        storageData.CurrentProject = "proj-other-456";

        // 5. Resolve callback
        pendingImage.onload();
        await Promise.resolve();

        // 6. Verify: delayed thumbnail writes to the original created project ("proj-initial-123"), NOT the switched project ("proj-other-456")
        expect(storageData.CurrentProject).toBe("proj-other-456");
        expect(storageData.Projects["proj-other-456"].ProjectData).toEqual({
            blocks: ["other-data"]
        });
        expect(storageData.Projects["proj-other-456"].ProjectImage).toBe("other-image");

        expect(storageData.Projects["proj-initial-123"].ProjectImage).toBe(
            "RENDERED_INITIAL_THUMB"
        );
        expect(storageData.Projects["proj-initial-123"].ProjectData).toEqual({
            blocks: ["initial-project-data"]
        });
    });

    test("Check B: initial workspace save with no CurrentProject reliably captures projectId so delayed thumbnail does not recreate deleted project", async () => {
        doSVG.mockReturnValue("<svg>initial-thumbnail</svg>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["initial-project-data"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "RENDERED_INITIAL_THUMB" };
                }
            }
        };

        const storageData = {
            CurrentProject: undefined,
            Projects: {}
        };

        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectImage: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
            saveLocally: jest.fn(async (data, image, id) => {
                if (id !== undefined) {
                    if (!storageData.Projects[id]) return;
                    storageData.Projects[id].ProjectData = data;
                    storageData.Projects[id].ProjectImage = image;
                    return;
                }
                const newId = "proj-initial-789";
                storageData.CurrentProject = newId;
                storageData.Projects[newId] = {
                    ProjectName: "My Song",
                    ProjectData: data,
                    ProjectImage: image,
                    DateLastModified: 1000
                };
            }),
            saveThumbnail: jest.fn(async (image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectImage = image;
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Start initial save and complete creation
        await planetInterface.saveLocally();
        expect(storageData.CurrentProject).toBe("proj-initial-789");

        // 2. Delete the created project before thumbnail callback resolves
        delete storageData.Projects["proj-initial-789"];
        storageData.CurrentProject = undefined;

        // 3. Resolve callback
        pendingImage.onload();
        await Promise.resolve();

        // 4. Verify deleted project was NOT recreated and no phantom project was created
        expect(storageData.Projects["proj-initial-789"]).toBeUndefined();
        expect(Object.keys(storageData.Projects).length).toBe(0);
        expect(storageData.CurrentProject).toBeUndefined();
    });

    test("saveLocally: pending thumbnail callback executing while Planet remains open safely drops thumbnail if project was deleted or undefined", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["active-blocks"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "NEW_BITMAP_URL" };
                }
            }
        };

        const storageData = {
            CurrentProject: "proj1",
            Projects: {
                proj1: {
                    ProjectName: "Song 1",
                    ProjectData: { blocks: ["active-blocks"] },
                    ProjectImage: "img-1"
                }
            }
        };

        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectImage: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectImage || null,
            saveLocally: jest.fn(async (data, image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectData = data;
                storageData.Projects[target].ProjectImage = image;
            }),
            saveThumbnail: jest.fn(async (image, id) => {
                const target = id ?? storageData.CurrentProject;
                if (!storageData.Projects[target]) return;
                storageData.Projects[target].ProjectImage = image;
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Begin save while Planet is closed
        await planetInterface.saveLocally();
        expect(pendingImage).toBeDefined();

        // 2. User opens Planet and deletes proj1
        planetInterface.iframe.style.display = "block";
        delete storageData.Projects["proj1"];

        // 3. Thumbnail callback fires while Planet is STILL OPEN
        pendingImage.onload();
        await Promise.resolve();

        // 4. Verify thumbnail was NOT written and deleted project was NOT resurrected
        expect(realStorage.saveThumbnail).not.toHaveBeenCalled();
        expect(storageData.Projects["proj1"]).toBeUndefined();
    });

    test("saveLocally: captures newly created projectId during commitThumbnail when initial save had undefined CurrentProject", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["new-blocks"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "NEW_BITMAP_URL" };
                }
            }
        };

        let currentId = undefined;
        const storageData = {
            get CurrentProject() {
                return currentId;
            },
            Projects: {}
        };

        const realStorage = {
            data: storageData,
            getCurrentProjectID: jest.fn(() => currentId),
            getCurrentProjectImage: () => null,
            saveLocally: jest.fn(async () => ({ success: true })),
            saveThumbnail: jest.fn(async (image, id) => {
                if (storageData.Projects[id]) {
                    storageData.Projects[id].ProjectImage = image;
                }
            })
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. Call saveLocally with no initial CurrentProject (projectId starts undefined)
        const savePromise = planetInterface.saveLocally();

        // 2. Simulate project ID becoming available when initial data save resolves
        currentId = "proj-async-created";
        storageData.Projects["proj-async-created"] = {
            ProjectName: "New Project",
            ProjectData: { blocks: ["new-blocks"] },
            ProjectImage: null
        };

        await savePromise;

        // 3. Fire thumbnail callback
        expect(pendingImage).toBeDefined();
        pendingImage.onload();
        await Promise.resolve();

        // 4. Verify commitThumbnail retrieved currentId via getCurrentProjectID() and saved thumbnail
        expect(realStorage.saveThumbnail).toHaveBeenCalledWith(
            "NEW_BITMAP_URL",
            "proj-async-created"
        );
        expect(storageData.Projects["proj-async-created"].ProjectImage).toBe("NEW_BITMAP_URL");
    });

    test("saveLocally: saveThumbnail safely returns null when projectId cannot be determined and does not save thumbnail", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["blocks"] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "NEW_BITMAP_URL" };
                }
            }
        };

        const realStorage = {
            data: { Projects: {} },
            getCurrentProjectID: jest.fn(() => undefined),
            getCurrentProjectImage: () => null,
            saveLocally: jest.fn(async () => null),
            saveThumbnail: jest.fn(async () => {})
        };

        planetInterface.planet = { ProjectStorage: realStorage };
        planetInterface.iframe = { style: { display: "none" } };

        // 1. saveLocally starts with undefined project ID
        await planetInterface.saveLocally();

        // 2. Fire thumbnail callback while getCurrentProjectID continues to return undefined
        expect(pendingImage).toBeDefined();
        pendingImage.onload();
        await Promise.resolve();

        // 3. Verify saveThumbnail safely returned null without calling storage.saveThumbnail with undefined
        expect(realStorage.saveThumbnail).not.toHaveBeenCalled();
    });
    test("getCurrentProjectDescription/Image/TimeLastSaved", () => {
        const D = new Date(2020, 1, 1);
        planetInterface.planet = {
            ProjectStorage: {
                getCurrentProjectDescription: () => "desc",
                getCurrentProjectImage: () => "img.png",
                TimeLastSaved: D
            }
        };
        expect(planetInterface.getCurrentProjectDescription()).toBe("desc");
        expect(planetInterface.getCurrentProjectImage()).toBe("img.png");
        expect(planetInterface.getTimeLastSaved()).toBe(D);
    });
    test("openCurrentProject returns promise data", async () => {
        planetInterface.planet = {
            ProjectStorage: { getCurrentProjectData: jest.fn(async () => 123) }
        };
        await expect(planetInterface.openCurrentProject()).resolves.toBe(123);
    });
    test("openCurrentProject returns null when Planet storage is unavailable", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        planetInterface.planet = null;
        await expect(planetInterface.openCurrentProject()).resolves.toBeNull();
        expect(errorSpy).toHaveBeenCalledWith(
            "[PlanetInterface] openCurrentProject called before Planet storage is ready."
        );
        errorSpy.mockRestore();
    });
    test("openProjectFromPlanet proxies arguments", () => {
        planetInterface.planet = { openProjectFromPlanet: jest.fn() };
        planetInterface.openProjectFromPlanet("ID42", "oops");
        expect(planetInterface.planet.openProjectFromPlanet).toHaveBeenCalledWith("ID42", "oops");
    });
    test("openProjectFromPlanet returns safely when Planet backend is unavailable", () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        planetInterface.planet = null;

        expect(() => planetInterface.openProjectFromPlanet("ID42", "oops")).not.toThrow();
        expect(errorSpy).toHaveBeenCalledWith(
            "[PlanetInterface] openProjectFromPlanet called before Planet is ready."
        );

        errorSpy.mockRestore();
    });
    test("hideMusicBlocks also calls widgetWindows.hideAllWindows and disables DOM events after 250ms", () => {
        jest.useFakeTimers();
        planetInterface.hideMusicBlocks();

        expect(window.widgetWindows.hideAllWindows).toHaveBeenCalled();

        expect(mockActivity.stage.enableDOMEvents).not.toHaveBeenCalledWith(false);

        jest.advanceTimersByTime(250);
        expect(mockActivity.stage.enableDOMEvents).toHaveBeenCalledWith(false);

        jest.useRealTimers();
    });

    test("init(): success wires up planet, Converter, handlers, and mainCanvas", async () => {
        global._THIS_IS_MUSIC_BLOCKS_ = {};

        const iframe = document.getElementById("planet-iframe");
        const win = iframe.contentWindow;
        const stubPlanet = {
            Converter: "CONV",
            setLoadProjectFromData: jest.fn(),
            setPlanetClose: jest.fn(),
            setLoadNewProject: jest.fn(),
            setLoadProjectFromFile: jest.fn(),
            setOnConverterLoad: jest.fn()
        };

        win.makePlanet = jest.fn(async () => {});
        win.p = stubPlanet;

        await planetInterface.init();

        expect(planetInterface.planet).toBe(stubPlanet);

        expect(stubPlanet.setLoadProjectFromData).toHaveBeenCalledWith(expect.any(Function));
        expect(stubPlanet.setPlanetClose).toHaveBeenCalledWith(expect.any(Function));
        expect(stubPlanet.setLoadNewProject).toHaveBeenCalledWith(expect.any(Function));
        expect(stubPlanet.setLoadProjectFromFile).toHaveBeenCalledWith(expect.any(Function));
        expect(stubPlanet.setOnConverterLoad).toHaveBeenCalledWith(expect.any(Function));

        expect(window.Converter).toBe("CONV");
        expect(planetInterface.mainCanvas).toBe(mockActivity.canvas);
    });
    test("showPlanet: catch block when local-tab missing", () => {
        const overlay = document.getElementById("overlayCanvas");
        overlay.toDataURL = () => "PNG";
        planetInterface.planet = { open: jest.fn() };
        planetInterface.iframe = document.getElementById("planet-iframe");
        planetInterface.iframe.contentWindow = {
            document: { getElementById: () => null }
        };
        console.error = jest.fn();

        planetInterface.showPlanet();

        expect(console.error).toHaveBeenCalled();
    });
    test("saveLocally: non-empty SVG triggers image‑onload path", () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue("EXPORT");
        global.base64Encode = jest.fn(s => s);
        planetInterface.planet = {
            ProjectStorage: {
                getCurrentProjectImage: jest.fn(() => "OLD_IMAGE"),
                saveLocally: jest.fn()
            }
        };

        global.Image = class {
            set src(_v) {
                this.onload();
            }
        };

        global.createjs = {
            Bitmap: class {
                constructor(img) {}
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache(x, y, w, h) {
                    this.bitmapCache = { getCacheDataURL: () => "DATAURL" };
                }
            }
        };

        return planetInterface.saveLocally().then(() => {
            expect(planetInterface.planet.ProjectStorage.saveLocally).toHaveBeenNthCalledWith(
                1,
                "EXPORT",
                undefined
            );
            expect(planetInterface.planet.ProjectStorage.saveLocally).toHaveBeenNthCalledWith(
                2,
                "EXPORT",
                "DATAURL"
            );
        });
    });
    test("saveLocally keeps delayed thumbnail writes on the project being saved", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue("OLD_PROJECT_DATA");
        global.base64Encode = jest.fn(s => s);
        let currentProject = "old-project";
        let pendingImage;
        const saveLocally = jest.fn().mockResolvedValue();
        planetInterface.planet = {
            ProjectStorage: {
                getCurrentProjectID: jest.fn(() => currentProject),
                getCurrentProjectImage: jest.fn(() => "OLD_IMAGE"),
                saveLocally
            }
        };

        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "NEW_IMAGE" };
                }
            }
        };

        await planetInterface.saveLocally();
        currentProject = "new-project";
        pendingImage.onload();
        await Promise.resolve();

        expect(saveLocally).toHaveBeenNthCalledWith(
            1,
            "OLD_PROJECT_DATA",
            undefined,
            "old-project"
        );
        expect(saveLocally).toHaveBeenNthCalledWith(
            2,
            "OLD_PROJECT_DATA",
            "NEW_IMAGE",
            "old-project"
        );
    });

    test("saveLocally resolves after project data is persisted", () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue("EXPORT");
        global.base64Encode = jest.fn(s => s);

        let resolveSave;
        planetInterface.planet = {
            ProjectStorage: {
                getCurrentProjectImage: jest.fn(() => "OLD_IMAGE"),
                saveLocally: jest.fn(
                    () =>
                        new Promise(resolve => {
                            resolveSave = resolve;
                        })
                )
            }
        };

        global.Image = class {
            set src(_v) {}
        };

        const savePromise = planetInterface.saveLocally();

        expect(planetInterface.planet.ProjectStorage.saveLocally).toHaveBeenCalledWith(
            "EXPORT",
            undefined
        );

        let resolved = false;
        savePromise.then(() => {
            resolved = true;
        });

        return Promise.resolve()
            .then(() => {
                expect(resolved).toBe(false);
                resolveSave();
                return savePromise;
            })
            .then(() => {
                expect(resolved).toBe(true);
            });
    });
    it("loadProjectFromData shows error and returns early if data is undefined", () => {
        const saved_ = global._;
        global._ = jest.fn(str => str);
        planetInterface.iframe = { style: { display: "" } };
        mockActivity.blocks.trashStacks = ["3", "7"];
        mockActivity.blocks.actionHistory = [{ type: "trash", blockId: 3 }];
        mockActivity.blocks.redoActionHistory = [{ type: "trash", blockId: 7 }];
        planetInterface.loadProjectFromData(undefined, false);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith("project undefined");
        expect(mockActivity.sendAllToTrash).not.toHaveBeenCalled();
        expect(mockActivity.blocks.trashStacks).toEqual(["3", "7"]);
        expect(mockActivity.blocks.actionHistory).toEqual([{ type: "trash", blockId: 3 }]);
        expect(mockActivity.blocks.redoActionHistory).toEqual([{ type: "trash", blockId: 7 }]);
        global._ = saved_;
    });

    it("loadProjectFromData removes finishedLoading listener after load", () => {
        planetInterface.iframe = { style: { display: "" } };
        const offSpy = jest.spyOn(global.pubsub, "off");
        planetInterface.getCurrentProjectName = jest.fn(() => "foo");
        planetInterface.loadProjectFromData('{"test": 1}');
        global.pubsub.emit("finishedLoading");
        expect(offSpy).toHaveBeenCalledWith("finishedLoading", expect.any(Function));
        offSpy.mockRestore();
    });

    it("loadProjectFromData catches JSON parse errors and calls activity.errorMsg", () => {
        planetInterface.iframe = { style: { display: "" } };
        planetInterface.getCurrentProjectName = jest.fn(() => "foo");
        planetInterface.loadProjectFromData("invalid json");
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(expect.any(SyntaxError));
    });

    it("loadProjectFromData calls justLoadStart without errors when data is null", () => {
        mockActivity.justLoadStart.mockClear();
        mockActivity.errorMsg.mockClear();
        planetInterface.iframe = { style: { display: "" } };
        planetInterface.getCurrentProjectName = jest.fn(() => "Null Project");

        planetInterface.loadProjectFromData(null);

        expect(mockActivity.justLoadStart).toHaveBeenCalled();
        expect(mockActivity.errorMsg).not.toHaveBeenCalled();
    });

    it("loadProjectFromData calls justLoadStart without errors when data is 'undefined', 'null', empty string, or '[]'", () => {
        mockActivity.justLoadStart.mockClear();
        mockActivity.errorMsg.mockClear();
        planetInterface.iframe = { style: { display: "" } };
        planetInterface.getCurrentProjectName = jest.fn(() => "Empty Project");

        planetInterface.loadProjectFromData("undefined");
        expect(mockActivity.justLoadStart).toHaveBeenCalledTimes(1);

        planetInterface.loadProjectFromData("[]");
        expect(mockActivity.justLoadStart).toHaveBeenCalledTimes(2);

        planetInterface.loadProjectFromData("   [   ]  ");
        expect(mockActivity.justLoadStart).toHaveBeenCalledTimes(3);

        planetInterface.loadProjectFromData("");
        expect(mockActivity.justLoadStart).toHaveBeenCalledTimes(4);

        planetInterface.loadProjectFromData("null");
        expect(mockActivity.justLoadStart).toHaveBeenCalledTimes(5);

        expect(mockActivity.errorMsg).not.toHaveBeenCalled();
    });

    it("retains replacement project and enters valid state when active project is deleted and replacement ProjectData is null", async () => {
        const storageData = {
            CurrentProject: "proj1",
            Projects: {
                proj1: {
                    ProjectName: "Project 1",
                    ProjectData: JSON.stringify([{ name: "start" }]),
                    DateLastModified: 2000
                },
                proj2: {
                    ProjectName: "Project 2",
                    ProjectData: null,
                    DateLastModified: 1000
                }
            }
        };

        const initialiseSpy = jest.fn();
        const realStorage = {
            data: storageData,
            getCurrentProjectID: () => storageData.CurrentProject,
            getCurrentProjectName: () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectName ?? "",
            getCurrentProjectData: async () =>
                storageData.Projects[storageData.CurrentProject]?.ProjectData ?? null,
            deleteProject: async id => {
                const isCurrent = storageData.CurrentProject === id;
                delete storageData.Projects[id];
                if (isCurrent) {
                    const remaining = Object.keys(storageData.Projects);
                    storageData.CurrentProject = remaining.length > 0 ? remaining[0] : undefined;
                }
            },
            initialiseNewProject: initialiseSpy
        };

        mockActivity.justLoadStart.mockClear();
        mockActivity.errorMsg.mockClear();

        planetInterface.planet = {
            ProjectStorage: realStorage,
            loadNewProject: planetInterface.newProject.bind(planetInterface),
            loadProjectFromData: planetInterface.loadProjectFromData.bind(planetInterface),
            planetClose: planetInterface.closePlanet.bind(planetInterface),
            oldCurrentProjectID: "proj1"
        };
        planetInterface.iframe = { style: { display: "block" } };

        // 1. Two local projects exist
        expect(storageData.CurrentProject).toBe("proj1");
        expect(Object.keys(storageData.Projects)).toEqual(["proj1", "proj2"]);

        // 2. Active project is deleted
        await realStorage.deleteProject("proj1");
        expect(storageData.CurrentProject).toBe("proj2");

        // 3. Replacement project's record exists, but ProjectData is null
        expect(storageData.Projects["proj2"]).toBeDefined();
        expect(storageData.Projects["proj2"].ProjectData).toBeNull();

        // 4. Planet closes: the replacement project's null data is loaded
        const data = await realStorage.getCurrentProjectData();
        planetInterface.loadProjectFromData(data);

        // 5. Assert:
        // - Existing replacement project is retained as current project
        expect(realStorage.getCurrentProjectID()).toBe("proj2");
        // - No unintended extra project is created
        expect(initialiseSpy).not.toHaveBeenCalled();
        expect(Object.keys(storageData.Projects)).toEqual(["proj2"]);
        // - Workspace enters a valid state
        expect(mockActivity.justLoadStart).toHaveBeenCalled();
        expect(mockActivity.errorMsg).not.toHaveBeenCalled();
    });

    it("saveLocally handles quota exceeded error and shows storage warning", () => {
        const saved_ = global._;
        global._ = jest.fn(str => str);
        global.doSVG.mockReturnValue("");
        mockActivity.prepareExport.mockReturnValue("DATA");
        planetInterface.planet = {
            ProjectStorage: {
                saveLocally: jest.fn(() => {
                    throw { message: "Not enough space to save locally" };
                })
            }
        };
        planetInterface.saveLocally();
        expect(mockActivity.textMsg).toHaveBeenCalledWith(
            "Error: Unable to save because you ran out of local storage. Try deleting some saved projects."
        );
        global._ = saved_;
    });

    it("saveLocally shows the storage warning when the save promise rejects with QuotaExceededError", async () => {
        const saved_ = global._;
        global._ = jest.fn(str => str);
        global.doSVG.mockReturnValue("");
        mockActivity.prepareExport.mockReturnValue("DATA");
        const quotaError = Object.assign(new Error("quota"), { name: "QuotaExceededError" });
        planetInterface.planet = {
            ProjectStorage: { saveLocally: jest.fn().mockRejectedValue(quotaError) }
        };

        await planetInterface.saveLocally();

        expect(mockActivity.textMsg).toHaveBeenCalledWith(
            "Error: Unable to save because you ran out of local storage. Try deleting some saved projects."
        );
        global._ = saved_;
    });

    it("saveLocally shows a generic error message when the save promise rejects", async () => {
        const saved_ = global._;
        global._ = jest.fn(str => str);
        global.doSVG.mockReturnValue("");
        mockActivity.prepareExport.mockReturnValue("DATA");
        const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        planetInterface.planet = {
            ProjectStorage: { saveLocally: jest.fn().mockRejectedValue(new Error("boom")) }
        };

        const result = await planetInterface.saveLocally();

        expect(mockActivity.textMsg).toHaveBeenCalledWith("Could not save your project.");
        expect(result).toBe(false);
        expect(consoleSpy).toHaveBeenCalledWith(expect.any(Error));
        consoleSpy.mockRestore();
        global._ = saved_;
    });

    it("saveLocally can report and reject a project data save failure", async () => {
        const saved_ = global._;
        global._ = jest.fn(str => str);
        global.doSVG.mockReturnValue("");
        mockActivity.prepareExport.mockReturnValue("DATA");
        const saveError = new Error("boom");
        const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        planetInterface.planet = {
            ProjectStorage: { saveLocally: jest.fn().mockRejectedValue(saveError) }
        };

        await expect(planetInterface.saveLocally({ rejectOnProjectSaveError: true })).rejects.toBe(
            saveError
        );

        expect(mockActivity.textMsg).toHaveBeenCalledWith("Could not save your project.");
        expect(consoleSpy).toHaveBeenCalledWith(saveError);
        consoleSpy.mockRestore();
        global._ = saved_;
    });

    it("saveLocally rethrows unexpected errors and logs them", () => {
        global.doSVG.mockReturnValue("");
        mockActivity.prepareExport.mockReturnValue("DATA");
        const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const mockError = new Error("boom");
        planetInterface.planet = {
            ProjectStorage: {
                saveLocally: jest.fn(() => {
                    throw mockError;
                })
            }
        };
        expect(() => planetInterface.saveLocally()).toThrow(mockError);
        expect(consoleSpy).toHaveBeenCalledWith(mockError);
        consoleSpy.mockRestore();
    });
    it("init propagates initialization errors to the activity", async () => {
        const iframe = document.getElementById("planet-iframe");
        iframe.contentWindow.makePlanet = jest
            .fn()
            .mockRejectedValue(new Error("Failed to make planet"));
        await expect(planetInterface.init()).rejects.toThrow("Failed to make planet");
        expect(planetInterface.planet).toBeNull();
        expect(window.Converter).toBeUndefined();
    });

    it("project getters return safe defaults when Planet storage is unavailable", () => {
        planetInterface.planet = null;
        expect(planetInterface.getCurrentProjectName()).toBe("");
        expect(planetInterface.getCurrentProjectDescription()).toBe("");
        expect(planetInterface.getCurrentProjectImage()).toBeNull();
        expect(planetInterface.getTimeLastSaved()).toBeNull();
    });

    it("_pushBlockDisplayNames maps palette protoList block static labels", () => {
        const postMessage = jest.fn();
        planetInterface.iframe = {
            contentWindow: { postMessage }
        };
        mockActivity.blocks = {
            palettes: {
                dict: {
                    rhythm: {
                        protoList: {
                            note: { name: "note", staticLabels: ["Quarter Note"] }
                        }
                    }
                }
            }
        };
        planetInterface._pushBlockDisplayNames();
        expect(postMessage).toHaveBeenCalledWith(
            { type: "MB_BLOCK_NAMES", payload: { note: "Quarter Note" } },
            "*"
        );
    });

    test("saveLocally: catches and logs errors occurring inside image.onload thumbnail processing", async () => {
        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue({ blocks: ["blocks"] });
        mockActivity.blocks = {
            loadNewBlocks: jest.fn(),
            isLoading: jest.fn(() => false),
            runAfterLoad: jest.fn(),
            palettes: { _hideMenus: jest.fn() },
            trashStacks: []
        };
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    throw new Error("Bitmap bounds calculation error");
                }
            }
        };

        const storageData = { CurrentProject: "proj-err", Projects: { "proj-err": {} } };
        planetInterface.planet = {
            ProjectStorage: {
                data: storageData,
                getCurrentProjectID: () => "proj-err",
                saveLocally: jest.fn(async () => {})
            }
        };
        planetInterface.iframe = { style: { display: "none" } };

        await planetInterface.saveLocally();
        expect(pendingImage).toBeDefined();
        pendingImage.onload();

        expect(consoleErrorSpy).toHaveBeenCalledWith(expect.any(Error));
        consoleErrorSpy.mockRestore();
    });

    /**
     * Wires up a ProjectStorage mock plus the Image/createjs stubs needed for
     * saveLocally to complete its thumbnail path synchronously.
     */
    const setupThumbnailHarness = projectIdGetter => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue("EXPORT");
        global.base64Encode = jest.fn(s => s);

        const saveLocally = jest.fn(async () => {});
        planetInterface.planet = {
            ProjectStorage: {
                getCurrentProjectID: jest.fn(projectIdGetter),
                getCurrentProjectImage: jest.fn(() => "OLD_IMAGE"),
                saveLocally
            }
        };

        global.Image = class {
            set src(_value) {
                this.onload();
            }
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "DATAURL" };
                }
            }
        };

        return saveLocally;
    };

    test("saveLocally: reuses a fresh thumbnail for the same project", async () => {
        const saveLocally = setupThumbnailHarness(() => "proj-1");

        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(1);

        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(1);
        expect(saveLocally).toHaveBeenNthCalledWith(1, "EXPORT", undefined, "proj-1");
        expect(saveLocally).toHaveBeenNthCalledWith(2, "EXPORT", "DATAURL", "proj-1");
        expect(saveLocally).toHaveBeenNthCalledWith(3, "EXPORT", "DATAURL", "proj-1");
    });

    test("saveLocally: rebuilds the thumbnail once the artwork revision changes", async () => {
        setupThumbnailHarness(() => "proj-1");

        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(1);

        mockActivity.artworkRevision += 1;
        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(2);
    });

    test("saveLocally: a text-only edit after a save does not reuse the old thumbnail", async () => {
        require("../turtle");
        const Turtle = global.Turtle;
        const saveLocally = setupThumbnailHarness(() => "proj-1");

        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(1);
        expect(saveLocally).toHaveBeenNthCalledWith(2, "EXPORT", "DATAURL", "proj-1");

        // Render text through the real doShowText so the artwork revision is
        // advanced by the production code rather than by the test.
        global.createjs.Text = class {
            constructor(text, font, color) {
                this.text = text;
                this.font = font;
                this.color = color;
            }
            getMeasuredWidth() {
                return 10;
            }
            getMeasuredHeight() {
                return 10;
            }
        };
        const view = new Turtle.TurtleView();
        view.activity = mockActivity;
        view.container = { x: 0, y: 0 };
        view.orientation = 0;
        view._media = [];
        view.painter = { font: "sans-serif", canvasColor: "#00f", svgOutput: "" };
        view.turtles = { scale: 1, stage: { addChild: jest.fn() } };

        view.doShowText(20, "hi");
        expect(mockActivity.artworkRevision).toBe(1);

        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(2);
        expect(saveLocally).toHaveBeenLastCalledWith("EXPORT", "DATAURL", "proj-1");
    });

    test("saveLocally: invalidates a thumbnail whose artwork changed while it was rendering", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue("EXPORT");
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "DATAURL" };
                }
            }
        };
        const saveLocally = jest.fn(async () => {});
        planetInterface.planet = {
            ProjectStorage: {
                getCurrentProjectID: jest.fn(() => "proj-1"),
                getCurrentProjectImage: jest.fn(() => "OLD_IMAGE"),
                saveLocally
            }
        };

        // The thumbnail renders against the artwork revision at this moment.
        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(1);

        // Drawing continues before the deferred onload commits the thumbnail,
        // which records the revision captured at render time.
        mockActivity.artworkRevision += 1;
        pendingImage.onload();
        await Promise.resolve();

        // The recorded revision no longer matches, so the next save rebuilds.
        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(2);
    });

    test("saveLocally: rebuilds the thumbnail when a different project becomes current", async () => {
        let currentProject = "proj-1";
        const saveLocally = setupThumbnailHarness(() => currentProject);

        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(1);

        currentProject = "proj-2";
        await planetInterface.saveLocally();

        expect(doSVG).toHaveBeenCalledTimes(2);
        expect(saveLocally).toHaveBeenLastCalledWith("EXPORT", "DATAURL", "proj-2");
    });

    test("saveLocally: forceThumbnail rebuilds the thumbnail even when the cache is fresh", async () => {
        setupThumbnailHarness(() => "proj-1");

        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(1);

        await planetInterface.saveLocally({ forceThumbnail: true });
        expect(doSVG).toHaveBeenCalledTimes(2);
    });

    test("saveLocally: never reuses a thumbnail when the storage cannot report a project id", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue("EXPORT");
        global.base64Encode = jest.fn(s => s);

        const saveLocally = jest.fn(async () => {});
        planetInterface.planet = { ProjectStorage: { saveLocally } };

        global.Image = class {
            set src(_value) {
                this.onload();
            }
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 1, height: 1 };
                }
                cache() {
                    this.bitmapCache = { getCacheDataURL: () => "DATAURL" };
                }
            }
        };

        await planetInterface.saveLocally();
        await planetInterface.saveLocally();

        expect(doSVG).toHaveBeenCalledTimes(2);
        expect(saveLocally).toHaveBeenNthCalledWith(1, "EXPORT", undefined);
        expect(planetInterface._thumbnailCache.projectId).toBeUndefined();
        expect(planetInterface._thumbnailCache.url).toBeNull();
    });

    test("saveLocally: clears the thumbnail cache when no image is produced", async () => {
        const saveLocally = setupThumbnailHarness(() => "proj-1");

        // First save generates and caches a thumbnail.
        await planetInterface.saveLocally();
        expect(planetInterface._thumbnailCache.url).toBe("DATAURL");

        // A forced save with no artwork must drop the cached URL...
        doSVG.mockReturnValue("");
        await planetInterface.saveLocally({ forceThumbnail: true });
        expect(saveLocally).toHaveBeenLastCalledWith("EXPORT", undefined, "proj-1");
        expect(planetInterface._thumbnailCache.projectId).toBeUndefined();
        expect(planetInterface._thumbnailCache.url).toBeNull();

        // ...so the next save rebuilds instead of restoring the stale URL.
        doSVG.mockReturnValue("<svg/>");
        await planetInterface.saveLocally();
        expect(doSVG).toHaveBeenCalledTimes(3);
    });

    test("saveLocally: delegates thumbnail save to planet.saveThumbnail when available to refresh card", async () => {
        doSVG.mockReturnValue("<svg/>");
        mockActivity.prepareExport.mockReturnValue({ blocks: [] });
        global.base64Encode = jest.fn(s => s);

        let pendingImage;
        global.Image = class {
            constructor() {
                pendingImage = this;
            }
            set src(_value) {}
        };
        global.createjs = {
            Bitmap: class {
                getBounds() {
                    return { x: 0, y: 0, width: 10, height: 10 };
                }
                cache() {
                    this.bitmapCache = {
                        getCacheDataURL: () => "data:image/png;base64,renderedThumb"
                    };
                }
            }
        };

        const storageData = { CurrentProject: "proj-card", Projects: { "proj-card": {} } };
        const planetSaveThumbSpy = jest.fn(async () => {});
        planetInterface.planet = {
            saveThumbnail: planetSaveThumbSpy,
            ProjectStorage: {
                data: storageData,
                getCurrentProjectID: () => "proj-card",
                saveLocally: jest.fn(async () => {})
            }
        };
        planetInterface.iframe = { style: { display: "none" } };

        await planetInterface.saveLocally();
        expect(pendingImage).toBeDefined();
        await pendingImage.onload();

        expect(planetSaveThumbSpy).toHaveBeenCalledWith(
            "data:image/png;base64,renderedThumb",
            "proj-card"
        );
    });

    describe("_isCanvasBlank", () => {
        test("returns true for null, undefined, or 0-dimension canvas", () => {
            expect(planetInterface._isCanvasBlank(null)).toBe(true);
            expect(planetInterface._isCanvasBlank(undefined)).toBe(true);
            const getContext = () => ({
                getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) })
            });
            expect(planetInterface._isCanvasBlank({ width: 0, height: 0, getContext })).toBe(true);
            expect(planetInterface._isCanvasBlank({ width: 10, height: 0, getContext })).toBe(true);
            expect(planetInterface._isCanvasBlank({ width: 0, height: 10, getContext })).toBe(true);
        });

        test("returns true for completely transparent canvas buffer", () => {
            const buffer = new ArrayBuffer(4 * 4 * 4); // 4x4 RGBA
            const mockCanvas = {
                width: 4,
                height: 4,
                getContext: () => ({
                    getImageData: () => ({
                        data: new Uint8ClampedArray(buffer)
                    })
                })
            };
            expect(planetInterface._isCanvasBlank(mockCanvas)).toBe(true);
        });

        test("returns false when canvas buffer contains drawn pixels", () => {
            const buffer = new ArrayBuffer(4 * 4 * 4); // 4x4 RGBA
            const u8 = new Uint8ClampedArray(buffer);
            u8[0] = 255; // Red pixel
            const mockCanvas = {
                width: 4,
                height: 4,
                getContext: () => ({
                    getImageData: () => ({
                        data: u8
                    })
                })
            };
            expect(planetInterface._isCanvasBlank(mockCanvas)).toBe(false);
        });

        test("returns true if getContext throws or returns null", () => {
            const throwingCanvas = {
                width: 4,
                height: 4,
                getContext: () => {
                    throw new Error("Context error");
                }
            };
            expect(planetInterface._isCanvasBlank(throwingCanvas)).toBe(true);
            const nullCtxCanvas = {
                width: 4,
                height: 4,
                getContext: () => null
            };
            expect(planetInterface._isCanvasBlank(nullCtxCanvas)).toBe(true);
        });
    });

    describe("showPlanet preview integration", () => {
        let origDocById;

        beforeEach(() => {
            origDocById = global.docById;
        });

        afterEach(() => {
            global.docById = origDocById;
        });

        test("passes preview image to planet.open if overlayCanvas has artwork", () => {
            const mockPlanet = { open: jest.fn() };
            planetInterface.planet = mockPlanet;
            planetInterface.iframe = {
                style: { display: "none", zIndex: "0" },
                contentWindow: {
                    document: {
                        getElementById: () => ({ click: jest.fn() })
                    }
                }
            };

            const buffer = new ArrayBuffer(4 * 4 * 4);
            const u8 = new Uint8ClampedArray(buffer);
            u8[3] = 255; // Alpha > 0
            const canvasWithArt = {
                width: 4,
                height: 4,
                getContext: () => ({
                    getImageData: () => ({ data: u8 })
                }),
                toDataURL: () => "data:image/png;base64,artworkPreview"
            };

            global.docById = jest.fn(id => (id === "overlayCanvas" ? canvasWithArt : null));

            planetInterface.showPlanet();

            expect(mockPlanet.open).toHaveBeenCalledWith("data:image/png;base64,artworkPreview");
        });

        test("passes null to planet.open if overlayCanvas is blank or transparent", () => {
            const mockPlanet = { open: jest.fn() };
            planetInterface.planet = mockPlanet;
            planetInterface.iframe = {
                style: { display: "none", zIndex: "0" },
                contentWindow: {
                    document: {
                        getElementById: () => ({ click: jest.fn() })
                    }
                }
            };

            const buffer = new ArrayBuffer(4 * 4 * 4); // all 0
            const blankCanvas = {
                width: 4,
                height: 4,
                getContext: () => ({
                    getImageData: () => ({ data: new Uint8ClampedArray(buffer) })
                }),
                toDataURL: () => "data:image/png;base64,transparent"
            };

            global.docById = jest.fn(id => (id === "overlayCanvas" ? blankCanvas : null));

            planetInterface.showPlanet();

            expect(mockPlanet.open).toHaveBeenCalledWith(null);
        });

        test("showPlanet logs error and returns early if planet or planet.open is unavailable", () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            planetInterface.planet = null;
            planetInterface.showPlanet();
            expect(consoleSpy).toHaveBeenCalledWith(
                "[PlanetInterface] showPlanet called before Planet is ready."
            );
            planetInterface.planet = { open: "not-a-function" };
            planetInterface.showPlanet();
            expect(consoleSpy).toHaveBeenCalledTimes(2);
            consoleSpy.mockRestore();
        });

        test("passes null to planet.open if overlayCanvas.toDataURL throws", () => {
            const mockPlanet = { open: jest.fn() };
            planetInterface.planet = mockPlanet;
            planetInterface.iframe = {
                style: { display: "none", zIndex: "0" },
                contentWindow: {
                    document: {
                        getElementById: () => ({ click: jest.fn() })
                    }
                }
            };
            const throwingCanvas = {
                width: 4,
                height: 4,
                getContext: () => ({
                    getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255]) })
                }),
                toDataURL: () => {
                    throw new Error("SecurityError: tainted canvas");
                }
            };
            global.docById = jest.fn(id => (id === "overlayCanvas" ? throwingCanvas : null));
            planetInterface.showPlanet();
            expect(mockPlanet.open).toHaveBeenCalledWith(null);
        });
    });

    describe("beforeunload save-state synchronization (#11597)", () => {
        let SaveInterface;
        let savedJQuery;
        let savedTitleString;
        let savedGuideUrl;
        let savedTranslator;
        let beforeUnloadHandler;

        beforeEach(() => {
            savedJQuery = global.jQuery;
            savedTitleString = global.TITLESTRING;
            savedGuideUrl = global.GUIDEURL;
            savedTranslator = global._;
            beforeUnloadHandler = null;
            global._ = jest.fn(str => str);
            global.TITLESTRING = "Music Blocks";
            global.GUIDEURL = "Docs/guide/guide.html";
            global.jQuery = jest.fn(() => ({
                on: jest.fn((event, handler) => {
                    if (event === "beforeunload") {
                        beforeUnloadHandler = handler;
                    }
                }),
                trigger: jest.fn()
            }));
            ({ SaveInterface } = require("../SaveInterface"));
        });

        afterEach(() => {
            global.jQuery = savedJQuery;
            global.TITLESTRING = savedTitleString;
            global.GUIDEURL = savedGuideUrl;
            global._ = savedTranslator;
            delete mockActivity.save;
            delete mockActivity.planet;
        });

        function setupWiredSave() {
            let exported = '[{"name":"start"}]';
            let timeLastSaved = -1;
            let currentProjectId = "proj-1";
            const storage = {
                data: {
                    Projects: {
                        "proj-1": { ProjectData: exported }
                    }
                },
                _lastSaveFailed: false,
                _saveInProgress: false,
                getCurrentProjectID: () => currentProjectId,
                get TimeLastSaved() {
                    return timeLastSaved;
                },
                saveLocally: jest.fn(async data => {
                    if (data !== undefined && storage.data.Projects[currentProjectId]) {
                        storage.data.Projects[currentProjectId].ProjectData = data;
                    }
                    storage._lastSaveFailed = false;
                    timeLastSaved = Date.now();
                }),
                saveThumbnail: jest.fn(async () => {
                    timeLastSaved += 10;
                })
            };
            mockActivity.prepareExport.mockImplementation(() => exported);
            planetInterface.planet = {
                ProjectStorage: storage,
                close: jest.fn(),
                open: jest.fn()
            };
            planetInterface.iframe = { style: { display: "none" } };
            mockActivity.planet = planetInterface;
            mockActivity.save = new SaveInterface(mockActivity);

            return {
                storage,
                setExport: next => {
                    exported = next;
                },
                setCurrentProject: (id, recordData) => {
                    currentProjectId = id;
                    if (recordData !== undefined) {
                        storage.data.Projects[id] = { ProjectData: recordData };
                    }
                },
                setTimeLastSaved: t => {
                    timeLastSaved = t;
                },
                fireBeforeUnload: () => {
                    const preventDefault = jest.fn();
                    beforeUnloadHandler({ preventDefault });
                    return preventDefault;
                }
            };
        }

        test("does not trigger beforeunload warning after successful saveLocally", async () => {
            doSVG.mockReturnValue("");
            const { fireBeforeUnload, setExport } = setupWiredSave();

            setExport('[{"name":"start"},{"name":"note"}]');
            await planetInterface.saveLocally();

            expect(fireBeforeUnload()).not.toHaveBeenCalled();
        });

        test("triggers beforeunload warning when workspace changes are not yet saved", async () => {
            doSVG.mockReturnValue("");
            const { fireBeforeUnload, setExport } = setupWiredSave();

            await planetInterface.saveLocally();
            setExport('[{"name":"start"},{"name":"forward"}]');

            expect(fireBeforeUnload()).toHaveBeenCalled();
        });

        test("triggers beforeunload warning when Planet persistence fails or returns false", async () => {
            doSVG.mockReturnValue("");
            global._ = jest.fn(str => str);
            const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const { storage, fireBeforeUnload, setExport } = setupWiredSave();

            await planetInterface.saveLocally();
            expect(fireBeforeUnload()).not.toHaveBeenCalled();

            storage.saveLocally.mockRejectedValueOnce(new Error("storage failure"));
            setExport('[{"name":"start"},{"name":"tone"}]');
            const result = await planetInterface.saveLocally();
            expect(result).toBe(false);
            expect(fireBeforeUnload()).toHaveBeenCalled();

            storage.saveLocally.mockRejectedValueOnce(new Error("still failing"));
            await expect(
                planetInterface.saveLocally({ rejectOnProjectSaveError: true })
            ).rejects.toThrow("still failing");
            expect(fireBeforeUnload()).toHaveBeenCalled();

            // Missing target project returns explicit false from ProjectStorage.saveLocally.
            storage.saveLocally.mockResolvedValueOnce(false);
            mockActivity.textMsg.mockClear();
            const skippedResult = await planetInterface.saveLocally();
            expect(skippedResult).toBe(false);
            expect(mockActivity.textMsg).toHaveBeenCalledWith("Could not save your project.");
            expect(fireBeforeUnload()).toHaveBeenCalled();

            storage.saveLocally.mockResolvedValueOnce(false);
            await expect(
                planetInterface.saveLocally({ rejectOnProjectSaveError: true })
            ).rejects.toThrow("Project write was skipped");

            consoleErrorSpy.mockRestore();
        });

        test("keeps save-state synchronized when switching active Planet project", async () => {
            doSVG.mockReturnValue("");
            const { fireBeforeUnload, setExport, setCurrentProject, setTimeLastSaved } =
                setupWiredSave();

            await planetInterface.saveLocally();
            expect(fireBeforeUnload()).not.toHaveBeenCalled();

            // Simulate LocalPlanet.openProject advancing TimeLastSaved and persisting proj-2.
            const nextProjectData = '[{"name":"project-b"}]';
            setCurrentProject("proj-2", nextProjectData);
            setTimeLastSaved(999999);
            setExport(nextProjectData);
            planetInterface.loadProjectFromData(nextProjectData, false);
            global.pubsub.emit("finishedLoading");

            expect(fireBeforeUnload()).not.toHaveBeenCalled();

            // Subsequent edit to the newly opened project triggers beforeunload warning.
            setExport('[{"name":"project-b"},{"name":"edit"}]');
            expect(fireBeforeUnload()).toHaveBeenCalled();
        });

        test("keeps workspace dirty when non-merge load target is unpersisted or prior save failed", async () => {
            doSVG.mockReturnValue("");
            const { storage, fireBeforeUnload, setExport, setCurrentProject } = setupWiredSave();

            // Case 1: mergeProject(id) on empty project creates record with ProjectData: null
            // and calls loadProjectFromData(sourceData) with merge=false.
            const sourceData = '[{"name":"source-project"}]';
            setCurrentProject("proj-empty", null);
            setExport(sourceData);
            planetInterface.loadProjectFromData(sourceData, false);
            global.pubsub.emit("finishedLoading");
            expect(fireBeforeUnload()).toHaveBeenCalled();

            // Saving persists sourceData to proj-empty and clears warning.
            await planetInterface.saveLocally();
            expect(fireBeforeUnload()).not.toHaveBeenCalled();

            // Case 2: prior storage write failed (_lastSaveFailed = true); reopening does not clear warning.
            storage._lastSaveFailed = true;
            planetInterface.loadProjectFromData(sourceData, false);
            global.pubsub.emit("finishedLoading");
            expect(fireBeforeUnload()).toHaveBeenCalled();
        });

        test("scopes loadProjectFromData listeners by token so failed load cannot mark later merge clean", async () => {
            doSVG.mockReturnValue("");
            const { fireBeforeUnload, setExport } = setupWiredSave();
            const originalLoadNewBlocks = mockActivity.blocks.loadNewBlocks;

            try {
                await planetInterface.saveLocally();

                mockActivity.blocks.loadNewBlocks = jest
                    .fn()
                    .mockReturnValueOnce(1)
                    .mockReturnValueOnce(2);

                // First non-merge load fails via loadFailed for token 1.
                planetInterface.loadProjectFromData('[{"name":"bad"}]', false);
                global.pubsub.emit("loadFailed", { token: 1 });

                // Subsequent merge load finishes with token 2; workspace must remain dirty.
                setExport('[{"name":"start"},{"name":"merged"}]');
                planetInterface.loadProjectFromData('[{"name":"merged"}]', true);
                global.pubsub.emit("finishedLoading", { token: 2 });

                expect(fireBeforeUnload()).toHaveBeenCalled();
            } finally {
                mockActivity.blocks.loadNewBlocks = originalLoadNewBlocks;
            }
        });

        test("marks workspace dirty when merging project data into the active project", async () => {
            doSVG.mockReturnValue("");
            const { fireBeforeUnload, setExport } = setupWiredSave();

            await planetInterface.saveLocally();
            expect(fireBeforeUnload()).not.toHaveBeenCalled();

            setExport('[{"name":"start"},{"name":"merged"}]');
            planetInterface.loadProjectFromData('[{"name":"merged"}]', true);
            global.pubsub.emit("finishedLoading");

            expect(fireBeforeUnload()).toHaveBeenCalled();
        });

        test("closePlanet syncs timestamp after non-data Planet storage changes without clearing dirty state", async () => {
            doSVG.mockReturnValue("");
            const { fireBeforeUnload, setExport, setTimeLastSaved } = setupWiredSave();

            await planetInterface.saveLocally();
            expect(fireBeforeUnload()).not.toHaveBeenCalled();

            // Simulate deleting/renaming another project in Planet advancing TimeLastSaved.
            setTimeLastSaved(888888);
            planetInterface.closePlanet();
            expect(fireBeforeUnload()).not.toHaveBeenCalled();

            // If workspace itself was modified before closing Planet, warning still fires.
            setExport('[{"name":"unsaved-edit"}]');
            setTimeLastSaved(999999);
            planetInterface.closePlanet();
            expect(fireBeforeUnload()).toHaveBeenCalled();
        });

        test("keeps loaded snapshot dirty when a write is queued or committed baseData does not match independently", async () => {
            doSVG.mockReturnValue("");
            const { storage, fireBeforeUnload, setExport, setCurrentProject } = setupWiredSave();

            const remixData = '[{"name":"remix"}]';
            setCurrentProject("proj-remix", remixData);
            setExport(remixData);

            // 1. Queued-only: baseData matches, but _pendingWrites > 0 keeps load dirty.
            storage.baseData = { Projects: { "proj-remix": { ProjectData: remixData } } };
            storage._pendingWrites = 1;
            planetInterface.loadProjectFromData(remixData, false);
            global.pubsub.emit("finishedLoading");
            expect(fireBeforeUnload()).toHaveBeenCalled();

            // 2. Committed-mismatch only: _pendingWrites is 0, but baseData lacks the record.
            storage._pendingWrites = 0;
            storage.baseData = { Projects: { "proj-1": { ProjectData: '[{"name":"start"}]' } } };
            planetInterface.loadProjectFromData(remixData, false);
            global.pubsub.emit("finishedLoading");
            expect(fireBeforeUnload()).toHaveBeenCalled();

            // 3. Clean control: _pendingWrites is 0 and baseData matches.
            storage.baseData = { Projects: { "proj-remix": { ProjectData: remixData } } };
            planetInterface.loadProjectFromData(remixData, false);
            global.pubsub.emit("finishedLoading");
            expect(fireBeforeUnload()).not.toHaveBeenCalled();
        });

        test("uses committed baseData snapshot instead of stale captured data when overlapping writes commit newer data", async () => {
            doSVG.mockReturnValue("");
            const { storage, fireBeforeUnload, setExport } = setupWiredSave();

            const v1 = '[{"name":"v1"}]';
            const v2 = '[{"name":"v2"}]';
            storage.baseData = { Projects: { "proj-1": { ProjectData: v1 } } };
            storage.saveLocally.mockImplementationOnce(async () => {
                // Storage persisted v2 while workspace reverted to v1.
                storage.baseData.Projects["proj-1"].ProjectData = v2;
                storage.data.Projects["proj-1"].ProjectData = v2;
            });

            setExport(v1);
            await planetInterface.saveLocally();

            expect(fireBeforeUnload()).toHaveBeenCalled();
        });

        test("does not mark project B clean when a pending save for project A settles after switching", async () => {
            doSVG.mockReturnValue("");
            const { storage, fireBeforeUnload, setExport, setCurrentProject } = setupWiredSave();

            let resolveProjASave;
            storage.saveLocally.mockImplementationOnce(
                () =>
                    new Promise(resolve => {
                        resolveProjASave = resolve;
                    })
            );

            const sharedExport = '[{"name":"same-blocks"}]';
            setExport(sharedExport);
            const saveProjAPromise = planetInterface.saveLocally();

            // User switches to proj-2 whose copy is not persisted yet.
            setCurrentProject("proj-2", undefined);
            mockActivity.save.markUnsaved();

            resolveProjASave();
            await saveProjAPromise;

            expect(fireBeforeUnload()).toHaveBeenCalled();
        });
    });
});

describe("PlanetInterface when the top button container was never built", () => {
    const { Planet } = require("../../planet/js/Planet");
    let planetInterface;
    let container;
    let errorSpy;

    beforeEach(() => {
        container = document.getElementById("buttoncontainerTOP");
        container.remove();
        planetInterface = new PlanetInterface(mockActivity);
        planetInterface.iframe = document.getElementById("planet-iframe");
        planetInterface.iframe.style.display = "block";
        mockActivity.planet = { getCurrentProjectName: jest.fn(() => "Target") };
        mockActivity.sendAllToTrash.mockClear();
        mockActivity.blocks.loadNewBlocks.mockClear();
        mockActivity.justLoadStart.mockClear();
        errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        errorSpy.mockRestore();
        delete mockActivity.planet;
        document.body.appendChild(container);
    });

    const expectLoaded = () => {
        expect(mockActivity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith([[0, "start"]], false);
    };

    test("clears the workspace and loads the opened project", () => {
        planetInterface.loadProjectFromData('[[0,"start"]]');

        expectLoaded();
        expect(errorSpy).not.toHaveBeenCalled();
    });

    test("still loads the project when closing Planet throws", () => {
        const failure = new Error("close failed");
        jest.spyOn(planetInterface, "closePlanet").mockImplementation(() => {
            throw failure;
        });

        planetInterface.loadProjectFromData('[[0,"start"]]');

        expectLoaded();
        expect(errorSpy).toHaveBeenCalledWith(expect.any(String), failure);
    });

    test("New Project starts a project", () => {
        const initialiseNewProject = jest.fn(() => Promise.resolve("new-id"));
        planetInterface.planet = { ProjectStorage: { initialiseNewProject } };
        jest.spyOn(planetInterface, "saveLocally").mockImplementation(() => {});

        planetInterface.newProject();

        expect(initialiseNewProject).toHaveBeenCalled();
        expect(mockActivity.justLoadStart).toHaveBeenCalled();
        expect(planetInterface.saveLocally).toHaveBeenCalled();
    });

    test("the Close button returns to the editor", async () => {
        const planet = {
            ProjectStorage: { getCurrentProjectID: () => "open", data: { Projects: { open: {} } } },
            oldCurrentProjectID: "open",
            planetClose: planetInterface.closePlanet.bind(planetInterface)
        };

        await Planet.prototype.closeButton.call(planet);

        expect(planetInterface.iframe.style.display).toBe("none");
        expect(mockActivity.stage.enableDOMEvents).toHaveBeenLastCalledWith(true);
    });
});
