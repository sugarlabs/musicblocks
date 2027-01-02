/**
 * MusicBlocks v3.4.1
 *
 * @author Sapnil Biswas
 *
 * @copyright 2026 Musicblock Contributor
 *
 * @license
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

const jQueryMock = {
    tooltip: jest.fn(),
    modal: jest.fn()
};

global.jQuery = jest.fn(() => jQueryMock);

global._ = jest.fn(str => str);

global.LocalCard = jest.fn().mockImplementation(() => {
    return {
        init: jest.fn(),
        render: jest.fn()
    };
});

global.Publisher = jest.fn().mockImplementation(() => {
    return {
        init: jest.fn()
    };
});

const { LocalPlanet } = require("../LocalPlanet");

describe("LocalPlanet", () => {
    let mockPlanet;
    let localPlanet;

    beforeEach(() => {
        // Setup DOM for LocalPlanet
        document.body.innerHTML = `
            <div id="local-projects"></div>
            <p id="local-search-empty" hidden></p>
            <input id="local-search" />
            <button id="deleter-button"></button>
            <span id="deleter-title"></span>
            <span id="deleter-name"></span>
            <img id="local-project-image-testProj1" />
            <img id="local-project-image-testProj2" />
        `;

        mockPlanet = {
            ProjectStorage: {
                data: {
                    Projects: {
                        testProj1: {
                            ProjectName: "Project 1",
                            DateLastModified: 100,
                            ProjectData: "data1"
                        },
                        testProj2: {
                            ProjectName: "Project 2",
                            DateLastModified: 200,
                            ProjectData: "data2"
                        }
                    }
                },
                deleteProject: jest.fn(),
                getCurrentProjectID: jest.fn(() => "testProj1"),
                setCurrentProjectID: jest.fn(),
                getCurrentProjectData: jest.fn(() => null),
                initialiseNewProject: jest.fn()
            },
            loadProjectFromData: jest.fn()
        };

        // Reset global mocks
        global.jQuery.mockClear();
        jQueryMock.tooltip.mockClear();
        jQueryMock.modal.mockClear();
        global.LocalCard.mockClear();
        global.Publisher.mockClear();

        localPlanet = new LocalPlanet(mockPlanet);
    });

    describe("constructor", () => {
        it("should initialize default properties correctly", () => {
            expect(localPlanet.Planet).toBe(mockPlanet);
            expect(localPlanet.CookieDuration).toBe(3650);
            expect(localPlanet.ProjectTable).toBeNull();
            expect(localPlanet.projects).toBeNull();
            expect(localPlanet.DeleteModalID).toBeNull();
            expect(localPlanet.Publisher).toBeNull();
            expect(localPlanet.currentProjectImage).toBeNull();
            expect(localPlanet.currentProjectID).toBeNull();
        });
    });

    describe("init", () => {
        it("should set ProjectTable, refresh projects, init delete modal, and init Publisher", () => {
            const refreshSpy = jest.spyOn(localPlanet, "refreshProjectArray");
            const initDeleteModalSpy = jest.spyOn(localPlanet, "initDeleteModal");

            localPlanet.init();

            expect(localPlanet.ProjectTable).toBe(mockPlanet.ProjectStorage.data.Projects);
            expect(refreshSpy).toHaveBeenCalled();
            expect(initDeleteModalSpy).toHaveBeenCalled();
            expect(global.Publisher).toHaveBeenCalledWith(mockPlanet);
            expect(localPlanet.Publisher.init).toHaveBeenCalled();
        });

        it("should filter projects when local search input changes", () => {
            const filterSpy = jest.spyOn(localPlanet, "filterProjects");

            localPlanet.init();

            const input = document.getElementById("local-search");
            input.value = "Project 2";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            expect(filterSpy).toHaveBeenLastCalledWith("Project 2");
        });
    });

    describe("refreshProjectArray", () => {
        it("should populate and sort projects array by DateLastModified descending", () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.refreshProjectArray();

            // testProj2 (200) should be before testProj1 (100)
            expect(localPlanet.projects.length).toBe(2);
            expect(localPlanet.projects[0][0]).toBe("testProj2");
            expect(localPlanet.projects[1][0]).toBe("testProj1");
        });
    });

    describe("setCurrentProjectImage", () => {
        it("should update currentProjectImage and currentProjectID", () => {
            localPlanet.setCurrentProjectImage("test-image-src");

            expect(localPlanet.currentProjectImage).toBe("test-image-src");
            expect(mockPlanet.ProjectStorage.getCurrentProjectID).toHaveBeenCalled();
            expect(localPlanet.currentProjectID).toBe("testProj1");
        });
    });

    describe("initCards", () => {
        it("should instantiate and initialize LocalCard for each project", () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.refreshProjectArray();
            localPlanet.initCards();

            expect(global.LocalCard).toHaveBeenCalledTimes(2);
            expect(localPlanet.projects[0][1].init).toHaveBeenCalledWith("testProj2");
            expect(localPlanet.projects[1][1].init).toHaveBeenCalledWith("testProj1");
        });
    });

    describe("renderAllProjects", () => {
        it("should clear container, render each card, and update current project image if present", () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.refreshProjectArray();
            localPlanet.initCards();

            localPlanet.setCurrentProjectImage("new-image-src");
            localPlanet.renderAllProjects();

            expect(document.getElementById("local-projects").innerHTML).not.toBeNull();
            expect(localPlanet.projects[0][1].render).toHaveBeenCalled();
            expect(localPlanet.projects[1][1].render).toHaveBeenCalled();

            const currentImg = document.getElementById("local-project-image-testProj1");
            expect(currentImg.src).toContain("new-image-src");

            expect(global.jQuery).toHaveBeenCalledWith(".tooltipped");
            expect(jQueryMock.tooltip).toHaveBeenCalledWith({ delay: 50 });
        });

        it("removes cards left from an earlier render before rendering again", () => {
            const container = document.getElementById("local-projects");
            const stale = document.createElement("div");
            stale.className = "stale-card";
            container.appendChild(stale);
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.refreshProjectArray();
            localPlanet.initCards();

            localPlanet.renderAllProjects();

            expect(container.querySelector(".stale-card")).toBeNull();
            expect(container.children).toHaveLength(0);
        });

        it.each([null, "", "   "])(
            "should not overwrite card image if currentProjectImage is %p",
            image => {
                localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
                localPlanet.refreshProjectArray();
                localPlanet.initCards();

                const currentImg = document.getElementById("local-project-image-testProj1");
                currentImg.src = "original-card-image.png";

                localPlanet.setCurrentProjectImage(image);
                localPlanet.renderAllProjects();

                expect(currentImg.src).toContain("original-card-image.png");
            }
        );

        it("should not overwrite an existing persisted thumbnail with transient currentProjectImage", () => {
            mockPlanet.ProjectStorage.data.Projects.testProj1.ProjectImage =
                "persisted-thumbnail.png";
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.refreshProjectArray();
            localPlanet.initCards();

            const currentImg = document.getElementById("local-project-image-testProj1");
            currentImg.src = "persisted-thumbnail.png";

            localPlanet.setCurrentProjectImage("transient-preview.png");
            localPlanet.renderAllProjects();

            // Must preserve the persisted thumbnail and reject transient preview overwrite
            expect(currentImg.src).toBe("http://localhost/persisted-thumbnail.png");
        });
    });

    describe("updateProjects", () => {
        it("should remove tooltips, refresh array, init cards, and render projects", () => {
            const refreshSpy = jest.spyOn(localPlanet, "refreshProjectArray");
            const initCardsSpy = jest.spyOn(localPlanet, "initCards");
            const renderSpy = jest.spyOn(localPlanet, "renderAllProjects");

            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.updateProjects();

            expect(global.jQuery).toHaveBeenCalledWith(".tooltipped");
            expect(jQueryMock.tooltip).toHaveBeenCalledWith("remove");
            expect(refreshSpy).toHaveBeenCalled();
            expect(initCardsSpy).toHaveBeenCalled();
            expect(renderSpy).toHaveBeenCalled();
        });
    });

    describe("filterProjects", () => {
        beforeEach(() => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;

            localPlanet.projects = [
                ["testProj1", {}],
                ["testProj2", {}]
            ];

            document.body.insertAdjacentHTML(
                "beforeend",
                `
                    <div class="col">
                        <input id="local-project-input-testProj1" />
                    </div>
                    <div class="col">
                        <input id="local-project-input-testProj2" />
                    </div>
                `
            );
        });

        it("should filter projects by name case-insensitively", () => {
            localPlanet.filterProjects(" PROJECT 1 ");

            const project1 = document
                .getElementById("local-project-input-testProj1")
                .closest(".col");

            const project2 = document
                .getElementById("local-project-input-testProj2")
                .closest(".col");

            expect(localPlanet.searchString).toBe("project 1");
            expect(project1.style.display).toBe("");
            expect(project2.style.display).toBe("none");
        });

        it("should show an empty state when no projects match", () => {
            localPlanet.filterProjects("does not exist");

            const emptyState = document.getElementById("local-search-empty");

            expect(emptyState.hidden).toBe(false);
        });

        it("should hide the empty state when a project matches", () => {
            localPlanet.filterProjects("Project 1");

            const emptyState = document.getElementById("local-search-empty");

            expect(emptyState.hidden).toBe(true);
        });

        it("should show all projects and hide the empty state when search is cleared", () => {
            localPlanet.filterProjects("does not exist");
            localPlanet.filterProjects("");

            const project1 = document
                .getElementById("local-project-input-testProj1")
                .closest(".col");

            const project2 = document
                .getElementById("local-project-input-testProj2")
                .closest(".col");

            const emptyState = document.getElementById("local-search-empty");

            expect(project1.style.display).toBe("");
            expect(project2.style.display).toBe("");
            expect(emptyState.hidden).toBe(true);
        });
    });

    describe("initDeleteModal", () => {
        it("should attach click listener to deleter-button and delete project if DeleteModalID is set", () => {
            localPlanet.initDeleteModal();
            localPlanet.DeleteModalID = "testProj1";

            const btn = document.getElementById("deleter-button");
            btn.click();

            expect(mockPlanet.ProjectStorage.deleteProject).toHaveBeenCalledWith("testProj1");
        });

        it("should not delete project if DeleteModalID is null", () => {
            localPlanet.initDeleteModal();
            localPlanet.DeleteModalID = null;

            const btn = document.getElementById("deleter-button");
            btn.click();

            expect(mockPlanet.ProjectStorage.deleteProject).not.toHaveBeenCalled();
        });
    });

    describe("openDeleteModal", () => {
        it("should update DeleteModalID, DOM text elements, and open the modal", () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.openDeleteModal("testProj2");

            expect(localPlanet.DeleteModalID).toBe("testProj2");
            expect(document.getElementById("deleter-title").textContent).toBe("Project 2");
            expect(document.getElementById("deleter-name").textContent).toBe("Project 2");

            expect(global.jQuery).toHaveBeenCalledWith("#deleter");
            expect(jQueryMock.modal).toHaveBeenCalledWith("open");
        });
    });

    describe("openProject", () => {
        it("should set current project ID and load project from data", async () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            await localPlanet.openProject("testProj1");

            expect(mockPlanet.ProjectStorage.setCurrentProjectID).toHaveBeenCalledWith("testProj1");
            expect(mockPlanet.loadProjectFromData).toHaveBeenCalledWith("data1");
        });

        it("should still load the project when persisting the selection fails", async () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            mockPlanet.ProjectStorage.setCurrentProjectID.mockRejectedValueOnce(
                new Error("quota exceeded")
            );

            await expect(localPlanet.openProject("testProj1")).resolves.toBeUndefined();
            expect(mockPlanet.loadProjectFromData).toHaveBeenCalledWith("data1");
        });

        it("should not load an older project after a newer open changes the selection", async () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;

            let resolveFirstSave;
            mockPlanet.ProjectStorage.setCurrentProjectID
                .mockImplementationOnce(
                    () =>
                        new Promise(resolve => {
                            resolveFirstSave = resolve;
                        })
                )
                .mockImplementationOnce(() => {
                    // A newer selection wins while the first open is still pending.
                    mockPlanet.ProjectStorage.getCurrentProjectID.mockReturnValue("testProj2");
                    return Promise.resolve();
                });

            const firstOpen = localPlanet.openProject("testProj1");
            await localPlanet.openProject("testProj2");
            resolveFirstSave();
            await firstOpen;

            expect(mockPlanet.loadProjectFromData).toHaveBeenCalledTimes(1);
            expect(mockPlanet.loadProjectFromData).toHaveBeenCalledWith("data2");
        });

        it("should clear currentProjectImage when opening a project", async () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.currentProjectImage = "stale-preview.png";

            await localPlanet.openProject("testProj2");

            expect(localPlanet.currentProjectImage).toBeNull();
            expect(mockPlanet.ProjectStorage.setCurrentProjectID).toHaveBeenCalledWith("testProj2");
        });
    });

    describe("mergeProject", () => {
        it("should initialise new project and load data when current project data is null", async () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            // mock getCurrentProjectData to return null
            mockPlanet.ProjectStorage.getCurrentProjectData.mockResolvedValueOnce(null);

            await localPlanet.mergeProject("testProj2");

            expect(mockPlanet.ProjectStorage.getCurrentProjectData).toHaveBeenCalled();
            expect(mockPlanet.ProjectStorage.initialiseNewProject).toHaveBeenCalled();
            expect(mockPlanet.loadProjectFromData).toHaveBeenCalledWith("data2");
        });

        it("should load project data with merge flag true when current project data exists", async () => {
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            // mock getCurrentProjectData to return existing data
            mockPlanet.ProjectStorage.getCurrentProjectData.mockResolvedValueOnce("existing-data");

            await localPlanet.mergeProject("testProj1");

            expect(mockPlanet.ProjectStorage.getCurrentProjectData).toHaveBeenCalled();
            expect(mockPlanet.ProjectStorage.initialiseNewProject).not.toHaveBeenCalled();
            expect(mockPlanet.loadProjectFromData).toHaveBeenCalledWith("data1", true);
        });
    });

    describe("exportBackup and importBackupFile", () => {
        it("exports a ZIP backup file with individual .tb projects and manifest.json", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.exportBackup = jest.fn().mockResolvedValue({
                format: "musicblocks-planet-backup",
                version: 1,
                exportedAt: "2026-12-16T00:00:00.000Z",
                projects: [
                    {
                        ProjectName: "My Song",
                        ProjectData: '[[0,["start"],0,0,[]]]',
                        ProjectImage: null,
                        DateLastModified: 1700000000000
                    },
                    {
                        ProjectName: "My Song",
                        ProjectData: '[[0,["start"],10,10,[]]]',
                        ProjectImage: null,
                        DateLastModified: 1700000001000
                    }
                ]
            });
            const createObjectURL = jest.fn(() => "blob:backup-url");
            const revokeObjectURL = jest.fn();
            global.URL.createObjectURL = createObjectURL;
            global.URL.revokeObjectURL = revokeObjectURL;

            const clickSpy = jest
                .spyOn(HTMLAnchorElement.prototype, "click")
                .mockImplementation(() => {});

            const ok = await localPlanet.exportBackup();

            expect(ok).toBe(true);
            expect(createObjectURL).toHaveBeenCalledTimes(1);
            const blob = createObjectURL.mock.calls[0][0];
            expect(blob.type).toBe("application/zip");
            const zipBuffer = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsArrayBuffer(blob);
            });
            const zipBytes = new Uint8Array(zipBuffer);
            const entries = await ZipHelper.parseZip(zipBytes);
            const names = entries.map(e => e.name);
            expect(names).toEqual(["manifest.json", "My Song.tb", "My Song (2).tb"]);
            const manifest = JSON.parse(ZipHelper.decodeUtf8(entries[0].data));
            expect(manifest.format).toBe("musicblocks-planet-backup");
            expect(manifest.projects[0].file).toBe("My Song.tb");
            expect(manifest.projects[1].file).toBe("My Song (2).tb");
            expect(ZipHelper.decodeUtf8(entries[1].data)).toBe('[[0,["start"],0,0,[]]]');
            expect(clickSpy).toHaveBeenCalledTimes(1);
            expect(revokeObjectURL).toHaveBeenCalledWith("blob:backup-url");
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Exported 2 project(s).",
                false
            );
            clickSpy.mockRestore();
        });

        it("notifies and skips download when there are no projects to export", async () => {
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.exportBackup = jest.fn().mockResolvedValue({
                format: "musicblocks-planet-backup",
                version: 1,
                exportedAt: "2026-12-16T00:00:00.000Z",
                projects: []
            });

            const ok = await localPlanet.exportBackup();

            expect(ok).toBe(false);
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "No local projects to export.",
                false
            );
        });

        it("imports a backup file and refreshes LocalPlanet", async () => {
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 2, skipped: 0 });
            const updateSpy = jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const file = {
                text: jest.fn().mockResolvedValue(
                    JSON.stringify({
                        format: "musicblocks-planet-backup",
                        version: 1,
                        projects: []
                    })
                )
            };

            const result = await localPlanet.importBackupFile(file);

            expect(result).toEqual({ imported: 2, skipped: 0 });
            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledTimes(1);
            expect(updateSpy).toHaveBeenCalledTimes(1);
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Imported 2 project(s).",
                false
            );
        });

        it("shows an error toast when importing invalid JSON", async () => {
            jest.spyOn(console, "error").mockImplementation();
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest.fn();

            const file = {
                text: jest.fn().mockResolvedValue("not valid json")
            };

            const result = await localPlanet.importBackupFile(file);

            expect(result).toBeNull();
            expect(mockPlanet.ProjectStorage.importBackup).not.toHaveBeenCalled();
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Failed to import backup file. Please select a Music Blocks backup (.zip or .json) file.",
                true
            );
        });

        it("mentions skipped count in toast on partial import", async () => {
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 2, skipped: 1 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const file = {
                text: jest.fn().mockResolvedValue(
                    JSON.stringify({
                        format: "musicblocks-planet-backup",
                        version: 1,
                        projects: []
                    })
                )
            };

            await localPlanet.importBackupFile(file);

            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Imported 2 project(s) (1 skipped).",
                false
            );
        });

        it("shows an error toast when exportBackup rejects", async () => {
            jest.spyOn(console, "error").mockImplementation();
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.exportBackup = jest
                .fn()
                .mockRejectedValue(new Error("read failed"));

            const ok = await localPlanet.exportBackup();

            expect(ok).toBe(false);
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Failed to export backup.",
                true
            );
        });

        it("notifies when backup contains no valid projects", async () => {
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 0, skipped: 2 });
            const updateSpy = jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const file = {
                text: jest.fn().mockResolvedValue(
                    JSON.stringify({
                        format: "musicblocks-planet-backup",
                        version: 1,
                        projects: []
                    })
                )
            };

            const result = await localPlanet.importBackupFile(file);

            expect(result).toEqual({ imported: 0, skipped: 2 });
            expect(updateSpy).toHaveBeenCalledTimes(1);
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "No valid projects found in backup.",
                true
            );
        });

        it("wires export and import DOM controls during init()", async () => {
            document.body.innerHTML += `
                <button id="local-export-backup"></button>
                <button id="local-import-backup"></button>
                <input id="local-import-backup-input" type="file" />
            `;
            const exportSpy = jest.spyOn(localPlanet, "exportBackup").mockResolvedValue(true);
            const importSpy = jest
                .spyOn(localPlanet, "importBackupFile")
                .mockResolvedValue({ imported: 1, skipped: 0 });
            const inputEl = document.getElementById("local-import-backup-input");
            const inputClickSpy = jest.spyOn(inputEl, "click").mockImplementation();

            localPlanet.init();

            document.getElementById("local-export-backup").click();
            expect(exportSpy).toHaveBeenCalledTimes(1);

            document.getElementById("local-import-backup").click();
            expect(inputClickSpy).toHaveBeenCalledTimes(1);

            const fakeFile = { text: jest.fn().mockResolvedValue("{}") };
            Object.defineProperty(inputEl, "files", { value: [fakeFile], configurable: true });
            inputEl.dispatchEvent(new Event("change"));
            await Promise.resolve();

            expect(importSpy).toHaveBeenCalledWith(fakeFile);
        });

        it("imports a ZIP backup containing manifest.json and .tb files", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 1, skipped: 0 });
            const updateSpy = jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const zipBytes = ZipHelper.createZip([
                {
                    name: "manifest.json",
                    data: JSON.stringify({
                        format: "musicblocks-planet-backup",
                        version: 1,
                        projects: [
                            {
                                file: "Song.tb",
                                ProjectName: "Song",
                                ProjectImage: null,
                                DateLastModified: 1700000000000
                            }
                        ]
                    })
                },
                {
                    name: "Song.tb",
                    data: '[[0,["start"],0,0,[]]]'
                }
            ]);

            const file = {
                name: "backup.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            };

            const result = await localPlanet.importBackupFile(file);

            expect(result).toEqual({ imported: 1, skipped: 0 });
            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        file: "Song.tb",
                        ProjectName: "Song",
                        ProjectData: '[[0,["start"],0,0,[]]]',
                        ProjectImage: null,
                        DateLastModified: 1700000000000
                    }
                ]
            });
            expect(updateSpy).toHaveBeenCalledTimes(1);
        });

        it("imports a plain ZIP of .tb files without manifest.json", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 1, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const zipBytes = ZipHelper.createZip([
                { name: "__MACOSX/._Song.tb", data: "ignored" },
                { name: "projects/Waltz.tb", data: '[[0,["start"],0,0,[]]]' }
            ]);

            const file = {
                name: "projects.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            };

            const result = await localPlanet.importBackupFile(file);

            expect(result).toEqual({ imported: 1, skipped: 0 });
            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "Waltz",
                        ProjectData: '[[0,["start"],0,0,[]]]',
                        ProjectImage: null
                    }
                ]
            });
        });

        it("parses DEFLATE-compressed ZIP entries in ZipHelper", async () => {
            const zlib = require("zlib");
            const ZipHelper = require("../ZipHelper");
            const content = Buffer.from('[[0,["start"],0,0,[]]]', "utf8");
            const compressed = zlib.deflateRawSync(content);
            const nameBytes = Buffer.from("deflated.tb", "utf8");

            // Compute CRC-32 via zlib.crc32 if available, else via createZip on uncompressed
            const storeZip = ZipHelper.createZip([{ name: "deflated.tb", data: content }]);
            const crc = new DataView(storeZip.buffer).getUint32(14, true);

            const localHeader = Buffer.alloc(30 + nameBytes.length);
            localHeader.writeUInt32LE(0x04034b50, 0);
            localHeader.writeUInt16LE(20, 4);
            localHeader.writeUInt16LE(0x0800, 6);
            localHeader.writeUInt16LE(8, 8);
            localHeader.writeUInt32LE(crc, 14);
            localHeader.writeUInt32LE(compressed.length, 18);
            localHeader.writeUInt32LE(content.length, 22);
            localHeader.writeUInt16LE(nameBytes.length, 26);
            nameBytes.copy(localHeader, 30);

            const centralOffset = localHeader.length + compressed.length;
            const centralHeader = Buffer.alloc(46 + nameBytes.length);
            centralHeader.writeUInt32LE(0x02014b50, 0);
            centralHeader.writeUInt16LE(20, 4);
            centralHeader.writeUInt16LE(20, 6);
            centralHeader.writeUInt16LE(0x0800, 8);
            centralHeader.writeUInt16LE(8, 10);
            centralHeader.writeUInt32LE(crc, 16);
            centralHeader.writeUInt32LE(compressed.length, 20);
            centralHeader.writeUInt32LE(content.length, 24);
            centralHeader.writeUInt16LE(nameBytes.length, 28);
            centralHeader.writeUInt32LE(0, 42);
            nameBytes.copy(centralHeader, 46);

            const eocd = Buffer.alloc(22);
            eocd.writeUInt32LE(0x06054b50, 0);
            eocd.writeUInt16LE(1, 8);
            eocd.writeUInt16LE(1, 10);
            eocd.writeUInt32LE(centralHeader.length, 12);
            eocd.writeUInt32LE(centralOffset, 16);

            const fullZip = Buffer.concat([localHeader, compressed, centralHeader, eocd]);
            const parsed = await ZipHelper.parseZip(new Uint8Array(fullZip));
            expect(parsed).toHaveLength(1);
            expect(parsed[0].name).toBe("deflated.tb");
            expect(ZipHelper.decodeUtf8(parsed[0].data)).toBe(content.toString("utf8"));
        });

        it("imports a Global Planet repo ZIP using metaData.json projectName and updatedAt", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 1, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const createdAt = "2026-12-20T08:00:00.000Z";
            const updatedAt = "2026-12-27T08:41:34.442Z";
            const zipBytes = ZipHelper.createZip([
                {
                    name: "musicblocks-planet-My-First-Melody-uuid/metaData.json",
                    data: JSON.stringify({
                        projectName: "My First Melody",
                        createdAt,
                        updatedAt,
                        theme: "music,math",
                        isMusicBlocks: true
                    })
                },
                {
                    name: "musicblocks-planet-My-First-Melody-uuid/projectData.json",
                    data: '[[0,["start"],0,0,[]]]'
                }
            ]);

            const file = {
                name: "My-First-Melody-uuid.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            };

            const result = await localPlanet.importBackupFile(file);

            expect(result).toEqual({ imported: 1, skipped: 0 });
            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "My First Melody",
                        ProjectData: '[[0,["start"],0,0,[]]]',
                        ProjectImage: null,
                        DateLastModified: Date.parse(updatedAt)
                    }
                ]
            });
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Imported 1 project(s).",
                false
            );
        });

        it("falls back to folder or archive name when repo ZIP lacks valid metaData.json", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 1, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const zipBytes = ZipHelper.createZip([
                {
                    name: "repo-folder/metaData.json",
                    data: "{invalid json"
                },
                {
                    name: "repo-folder/projectData.json",
                    data: '[[0,["start"],0,0,[]]]'
                }
            ]);

            const file = {
                name: "FallbackArchive.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            };

            await localPlanet.importBackupFile(file);

            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "repo-folder",
                        ProjectData: '[[0,["start"],0,0,[]]]',
                        ProjectImage: null
                    }
                ]
            });
        });

        it("keeps repo metadata scoped by directory, preserves standalone projects, and skips invalid timestamps", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 3, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const createdAt = "2026-12-21T10:15:00.000Z";
            const zipBytes = ZipHelper.createZip([
                {
                    name: "A/metaData.json",
                    data: JSON.stringify({
                        projectName: "Repo A",
                        updatedAt: "",
                        createdAt
                    })
                },
                {
                    name: "A/projectData.json",
                    data: '[[0,["start"],0,0,[]]]'
                },
                {
                    name: "B/projectData.json",
                    data: '[[0,["start"],20,20,[]]]'
                },
                {
                    name: "Waltz.tb",
                    data: '[[0,["start"],40,40,[]]]'
                }
            ]);

            const file = {
                name: "mixed.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            };

            await localPlanet.importBackupFile(file);

            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "Repo A",
                        ProjectData: '[[0,["start"],0,0,[]]]',
                        ProjectImage: null,
                        DateLastModified: Date.parse(createdAt)
                    },
                    {
                        ProjectName: "B",
                        ProjectData: '[[0,["start"],20,20,[]]]',
                        ProjectImage: null
                    },
                    {
                        ProjectName: "Waltz",
                        ProjectData: '[[0,["start"],40,40,[]]]',
                        ProjectImage: null
                    }
                ]
            });
        });

        it("still imports valid block-array data stored in a file named metadata.json", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 1, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const zipBytes = ZipHelper.createZip([
                {
                    name: "metadata.json",
                    data: '[[0,["start"],5,5,[]]]'
                }
            ]);

            await localPlanet.importBackupFile({
                name: "plain.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            });

            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "metadata",
                        ProjectData: '[[0,["start"],5,5,[]]]',
                        ProjectImage: null
                    }
                ]
            });
        });

        it("skips standalone metadata.json containing null", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 1, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const zipBytes = ZipHelper.createZip([
                { name: "metadata.json", data: "null" },
                { name: "Waltz.tb", data: '[[0,["start"],3,4,[]]]' }
            ]);

            await localPlanet.importBackupFile({
                name: "plain.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            });

            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "Waltz",
                        ProjectData: '[[0,["start"],3,4,[]]]',
                        ProjectImage: null
                    }
                ]
            });
        });

        it("rejects Global Planet projectData.json with invalid UTF-8 and notifies error", async () => {
            const origTextDecoder = global.TextDecoder;
            global.TextDecoder = require("node:util").TextDecoder;
            try {
                const ZipHelper = require("../ZipHelper");
                mockPlanet.SaveInterface = { showToast: jest.fn() };
                mockPlanet.ProjectStorage.importBackup = jest.fn();
                const consoleErrSpy = jest.spyOn(console, "error").mockImplementation(() => {});

                const zipBytes = ZipHelper.createZip([
                    { name: "repo/projectData.json", data: new Uint8Array([0xff, 0xfe, 0xfd]) }
                ]);

                const result = await localPlanet.importBackupFile({
                    name: "invalid-utf8.zip",
                    arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
                });

                consoleErrSpy.mockRestore();
                expect(result).toBeNull();
                expect(mockPlanet.ProjectStorage.importBackup).not.toHaveBeenCalled();
                expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                    expect.stringContaining("Failed to import backup file"),
                    true
                );
            } finally {
                global.TextDecoder = origTextDecoder;
            }
        });

        it("imports two manifestless Global Planet folders with distinct names and duplicate metadata variants", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 2, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const zipBytes = ZipHelper.createZip([
                { name: "repo1/METADATA.json", data: "{invalid-json" },
                {
                    name: "repo1/metaData.json",
                    data: JSON.stringify({ projectName: "Repo One" })
                },
                {
                    name: "repo1/MetaData.json",
                    data: JSON.stringify({ projectName: "Duplicate Ignored" })
                },
                { name: "repo1/projectData.json", data: '[[0,["start"],10,10,[]]]' },
                {
                    name: "repo2/metaData.json",
                    data: JSON.stringify({ projectName: "Repo Two" })
                },
                { name: "repo2/projectData.json", data: '[[0,["start"],200,200,[]]]' }
            ]);

            await localPlanet.importBackupFile({
                name: "two-repos.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            });

            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "Repo One",
                        ProjectData: '[[0,["start"],10,10,[]]]',
                        ProjectImage: null
                    },
                    {
                        ProjectName: "Repo Two",
                        ProjectData: '[[0,["start"],200,200,[]]]',
                        ProjectImage: null
                    }
                ]
            });
        });

        it("preserves block-array metadata.json in a repo folder even after valid metadata object", async () => {
            const ZipHelper = require("../ZipHelper");
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            mockPlanet.ProjectStorage.importBackup = jest
                .fn()
                .mockResolvedValue({ imported: 2, skipped: 0 });
            jest.spyOn(localPlanet, "updateProjects").mockImplementation();

            const zipBytes = ZipHelper.createZip([
                {
                    name: "repo/metaData.json",
                    data: JSON.stringify({ projectName: "Repo Song" })
                },
                {
                    name: "repo/metadata.json",
                    data: '[[0,["start"],5,5,[]]]'
                },
                {
                    name: "repo/projectData.json",
                    data: '[[0,["start"],15,15,[]]]'
                }
            ]);

            await localPlanet.importBackupFile({
                name: "mixed-metadata.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
            });

            expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                format: "musicblocks-planet-backup",
                version: 1,
                projects: [
                    {
                        ProjectName: "Repo Song",
                        ProjectData: '[[0,["start"],15,15,[]]]',
                        ProjectImage: null
                    },
                    {
                        ProjectName: "metadata",
                        ProjectData: '[[0,["start"],5,5,[]]]',
                        ProjectImage: null
                    }
                ]
            });
        });

        it("isolates invalid UTF-8 repo entry so valid sibling projects still import", async () => {
            const origTextDecoder = global.TextDecoder;
            global.TextDecoder = require("node:util").TextDecoder;
            try {
                const ZipHelper = require("../ZipHelper");
                mockPlanet.SaveInterface = { showToast: jest.fn() };
                mockPlanet.ProjectStorage.importBackup = jest
                    .fn()
                    .mockResolvedValue({ imported: 1, skipped: 0 });
                jest.spyOn(localPlanet, "updateProjects").mockImplementation();

                const zipBytes = ZipHelper.createZip([
                    { name: "bad/projectData.json", data: new Uint8Array([0xff, 0xfe, 0xfd]) },
                    {
                        name: "good/metaData.json",
                        data: JSON.stringify({ projectName: "Good Song" })
                    },
                    { name: "good/projectData.json", data: '[[0,["start"],30,30,[]]]' }
                ]);

                const result = await localPlanet.importBackupFile({
                    name: "partial-invalid-utf8.zip",
                    arrayBuffer: jest.fn().mockResolvedValue(zipBytes.buffer)
                });

                expect(result).toEqual({ imported: 1, skipped: 0 });
                expect(mockPlanet.ProjectStorage.importBackup).toHaveBeenCalledWith({
                    format: "musicblocks-planet-backup",
                    version: 1,
                    projects: [
                        {
                            ProjectName: "Good Song",
                            ProjectData: '[[0,["start"],30,30,[]]]',
                            ProjectImage: null
                        }
                    ]
                });
            } finally {
                global.TextDecoder = origTextDecoder;
            }
        });

        it("round-trips a two-project Planet backup through exportBackup and importBackupFile keeping each name", async () => {
            const ProjectStorage = require("../ProjectStorage");
            const ZipHelper = require("../ZipHelper");
            const stored = new Map();
            const realStorage = new ProjectStorage(mockPlanet);
            realStorage.LocalStorage = {
                getItem: jest.fn(async key => (stored.has(key) ? stored.get(key) : null)),
                setItem: jest.fn(async (key, val) => {
                    stored.set(key, val);
                })
            };
            realStorage.data = {
                Projects: {
                    p1: {
                        ProjectName: "Aurora Melody",
                        ProjectData: '[[0,["start"],10,10,[]]]',
                        ProjectImage: null,
                        DateLastModified: 1700000000000
                    },
                    p2: {
                        ProjectName: "Solar Rhythm",
                        ProjectData: '[[0,["start"],20,20,[]]]',
                        ProjectImage: null,
                        DateLastModified: 1700000001000
                    }
                }
            };

            mockPlanet.ProjectStorage = realStorage;
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            localPlanet = new LocalPlanet(mockPlanet);

            let capturedBlob = null;
            global.URL.createObjectURL = jest.fn(blob => {
                capturedBlob = blob;
                return "blob:roundtrip";
            });
            global.URL.revokeObjectURL = jest.fn();
            const clickSpy = jest
                .spyOn(HTMLAnchorElement.prototype, "click")
                .mockImplementation(() => {});

            const exported = await localPlanet.exportBackup();
            clickSpy.mockRestore();
            expect(exported).toBe(true);

            const zipBuffer = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsArrayBuffer(capturedBlob);
            });
            const zipEntries = await ZipHelper.parseZip(new Uint8Array(zipBuffer));
            expect(zipEntries.map(e => e.name)).toContain("manifest.json");

            // Reset storage before importing back
            realStorage.data = { Projects: {} };
            const result = await localPlanet.importBackupFile({
                name: "musicblocks-projects-backup.zip",
                arrayBuffer: jest.fn().mockResolvedValue(zipBuffer)
            });

            expect(result).toEqual({ imported: 2, skipped: 0 });
            const importedProjects = Object.values(realStorage.data.Projects);
            expect(importedProjects.map(p => [p.ProjectName, p.ProjectData])).toEqual([
                ["Aurora Melody", '[[0,["start"],10,10,[]]]'],
                ["Solar Rhythm", '[[0,["start"],20,20,[]]]']
            ]);
        });
    });
});
