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

    describe("project folders", () => {
        const savedFolders = () => [
            { id: "lessons", name: "Lessons", projectIds: ["testProj1"] },
            { id: "practice", name: "Practice", projectIds: [] }
        ];
        const control = name => document.getElementById(`local-folder-${name}`);
        const project = id => document.getElementById(`local-project-input-${id}`).closest(".col");
        const choose = (select, value) => {
            select.value = value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
        };
        const finishChange = () => new Promise(resolve => setTimeout(resolve, 0));

        beforeEach(async () => {
            document.body.insertAdjacentHTML(
                "beforeend",
                `<div id="local-folder-controls" hidden>
                    <select id="local-folder-filter"></select>
                    <button type="button" id="local-folder-add"></button>
                    <button type="button" id="local-folder-rename"></button>
                    <button type="button" id="local-folder-remove"></button>
                    <form id="local-folder-form" hidden>
                        <input id="local-folder-name" required>
                        <button type="submit" id="local-folder-save"></button>
                        <button type="button" id="local-folder-cancel"></button>
                    </form>
                </div>`
            );
            const container = document.getElementById("local-projects");
            for (const id of ["testProj1", "testProj2"]) {
                container.insertAdjacentHTML(
                    "beforeend",
                    `<div class="col">
                        <input id="local-project-input-${id}" />
                        <label hidden>
                            <select id="local-project-folder-${id}" data-project-folder="${id}"></select>
                        </label>
                    </div>`
                );
            }

            Object.assign(mockPlanet.ProjectStorage, {
                getProjectFolders: jest.fn().mockResolvedValue(savedFolders()),
                saveProjectFolder: jest.fn(),
                removeProjectFolder: jest.fn(),
                moveProjectToFolder: jest.fn()
            });
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
            localPlanet.refreshProjectArray();
            await localPlanet.initFolderControls();
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it("loads saved folders and identifies the project with no folder as Unfiled", () => {
            expect(control("controls").hidden).toBe(false);
            expect(Array.from(control("filter").options, option => option.text)).toEqual([
                "All projects",
                "Unfiled",
                "Lessons",
                "Practice"
            ]);
            expect(document.getElementById("local-project-folder-testProj1").value).toBe("lessons");
            expect(document.getElementById("local-project-folder-testProj2").value).toBe("");
            expect(control("rename").disabled).toBe(true);
        });

        it("combines the active folder with name search, then switches to Unfiled", () => {
            choose(control("filter"), "lessons");
            expect(project("testProj1").style.display).toBe("");
            expect(project("testProj2").style.display).toBe("none");
            expect(control("rename").disabled).toBe(false);

            localPlanet.filterProjects("Project 2");
            expect(project("testProj1").style.display).toBe("none");
            expect(document.getElementById("local-search-empty").textContent).toBe(
                "No projects match your search."
            );
            choose(control("filter"), "unfiled");
            expect(project("testProj2").style.display).toBe("");
            expect(document.getElementById("local-search-empty").hidden).toBe(true);
            expect(control("remove").disabled).toBe(true);
        });

        it("shows an empty folder message when there is no search query", () => {
            choose(control("filter"), "practice");
            const empty = document.getElementById("local-search-empty");
            expect(empty.hidden).toBe(false);
            expect(empty.textContent).toBe("No projects in this folder.");
        });

        it("creates and renames folders through the same form and supports cancelling", async () => {
            const refs = mockPlanet.ProjectStorage;
            refs.saveProjectFolder.mockResolvedValueOnce([
                ...savedFolders(),
                { id: "samples", name: "Samples", projectIds: [] }
            ]);
            control("add").click();
            expect(document.activeElement).toBe(control("name"));
            control("name").value = "Samples";
            control("save").click();
            await finishChange();
            expect(refs.saveProjectFolder).toHaveBeenCalledWith("Samples", null);
            expect(control("form").hidden).toBe(true);
            expect(document.activeElement).toBe(control("add"));

            choose(control("filter"), "samples");
            control("rename").click();
            expect(control("name").value).toBe("Samples");
            control("cancel").click();
            expect(refs.saveProjectFolder).toHaveBeenCalledTimes(1);
            expect(document.activeElement).toBe(control("rename"));

            refs.saveProjectFolder.mockResolvedValueOnce([
                ...savedFolders(),
                { id: "samples", name: "New name", projectIds: [] }
            ]);
            control("rename").click();
            control("name").value = "New name";
            control("save").click();
            await finishChange();
            expect(refs.saveProjectFolder).toHaveBeenLastCalledWith("New name", "samples");
            expect(control("filter").selectedOptions[0].text).toBe("New name");
        });

        it("moves a project out of the active folder and updates the visible cards", async () => {
            const refs = mockPlanet.ProjectStorage;
            refs.moveProjectToFolder.mockResolvedValue([
                { id: "lessons", name: "Lessons", projectIds: [] },
                { id: "practice", name: "Practice", projectIds: ["testProj1"] }
            ]);
            choose(control("filter"), "lessons");
            choose(document.getElementById("local-project-folder-testProj1"), "practice");
            await finishChange();

            expect(refs.moveProjectToFolder).toHaveBeenCalledWith("testProj1", "practice");
            expect(project("testProj1").style.display).toBe("none");
            expect(document.activeElement).toBe(control("filter"));
            choose(control("filter"), "practice");
            expect(project("testProj1").style.display).toBe("");
        });

        it("resets to All projects after removing a folder, keeping its project visible", async () => {
            const refs = mockPlanet.ProjectStorage;
            const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
            refs.removeProjectFolder.mockResolvedValue([savedFolders()[1]]);
            choose(control("filter"), "lessons");
            control("remove").click();
            expect(refs.removeProjectFolder).not.toHaveBeenCalled();

            confirm.mockReturnValue(true);
            control("remove").click();
            await finishChange();
            expect(refs.removeProjectFolder).toHaveBeenCalledWith("lessons");
            expect(refs.deleteProject).not.toHaveBeenCalled();
            expect(control("filter").value).toBe("");
            expect(project("testProj1").style.display).toBe("");
            expect(document.getElementById("local-project-folder-testProj1").value).toBe("");
        });

        it("restores the move selector and reports a storage failure", async () => {
            mockPlanet.ProjectStorage.moveProjectToFolder.mockRejectedValue(
                new Error("Could not save")
            );
            const select = document.getElementById("local-project-folder-testProj1");
            choose(select, "practice");
            expect(select.disabled).toBe(true);
            await finishChange();
            expect(select.disabled).toBe(false);
            expect(select.value).toBe("lessons");
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith("Could not save", true);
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
});
