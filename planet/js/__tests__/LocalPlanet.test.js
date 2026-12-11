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

    describe("sort order", () => {
        beforeEach(() => {
            localStorage.clear();
            document.body.innerHTML += `
                <select id="local-sort-select">
                    <option value="RECENT">Most recent</option>
                    <option value="OLDEST">Oldest</option>
                    <option value="ALPHABETICAL">A-Z</option>
                    <option value="ALPHABETICAL_DESC">Z-A</option>
                </select>
            `;
            mockPlanet.ProjectStorage.data.Projects = {
                p1: { ProjectName: "beta", DateLastModified: 200, ProjectData: "d1" },
                p2: { ProjectName: "Alpha", DateLastModified: 100, ProjectData: "d2" },
                p3: { ProjectName: "gamma", DateLastModified: 300, ProjectData: "d3" },
                p4: { ProjectName: "alpha", DateLastModified: 250, ProjectData: "d4" }
            };
            localPlanet.ProjectTable = mockPlanet.ProjectStorage.data.Projects;
        });

        it("sorts RECENT, OLDEST, ALPHABETICAL (tie-broken by newest), and ALPHABETICAL_DESC", () => {
            localPlanet.refreshProjectArray();
            expect(localPlanet.projects.map(p => p[0])).toEqual(["p3", "p4", "p1", "p2"]);

            localPlanet.setSortOrder("OLDEST");
            expect(localPlanet.projects.map(p => p[0])).toEqual(["p2", "p1", "p4", "p3"]);

            localPlanet.setSortOrder("ALPHABETICAL");
            expect(localPlanet.projects.map(p => p[0])).toEqual(["p4", "p2", "p1", "p3"]);

            localPlanet.setSortOrder("ALPHABETICAL_DESC");
            expect(localPlanet.projects.map(p => p[0])).toEqual(["p3", "p1", "p4", "p2"]);
        });

        it("falls back to RECENT for invalid sort orders", () => {
            localPlanet.setSortOrder("INVALID_ORDER");
            expect(localPlanet.sortOrder).toBe("RECENT");
            expect(localPlanet.projects.map(p => p[0])).toEqual(["p3", "p4", "p1", "p2"]);
        });

        it("persists sortOrder to localStorage and restores it on init()", () => {
            localPlanet.setSortOrder("ALPHABETICAL");
            expect(localStorage.getItem("musicblocks-local-sort")).toBe("ALPHABETICAL");

            const restored = new LocalPlanet(mockPlanet);
            restored.init();
            expect(restored.sortOrder).toBe("ALPHABETICAL");
            expect(document.getElementById("local-sort-select").value).toBe("ALPHABETICAL");
            expect(restored.projects.map(p => p[0])).toEqual(["p4", "p2", "p1", "p3"]);
        });

        it("updates sort order when #local-sort-select changes", () => {
            localPlanet.init();
            const select = document.getElementById("local-sort-select");
            select.value = "OLDEST";
            select.dispatchEvent(new Event("change"));

            expect(localPlanet.sortOrder).toBe("OLDEST");
            expect(localPlanet.projects.map(p => p[0])).toEqual(["p2", "p1", "p4", "p3"]);
        });

        it("flushes pending card renames before rebuilding cards on sort change", () => {
            mockPlanet.ProjectStorage.renameProject = jest.fn();
            const pendingInput = document.createElement("input");
            pendingInput.id = "local-project-input-p1";
            pendingInput.value = "aaa-renamed";
            document.body.appendChild(pendingInput);

            const timerId = setTimeout(() => {}, 400);
            localPlanet.projects = [["p1", { _renameTimers: { p1: timerId } }]];

            localPlanet.setSortOrder("ALPHABETICAL");

            expect(mockPlanet.ProjectStorage.renameProject).toHaveBeenCalledWith(
                "p1",
                "aaa-renamed"
            );
            expect(mockPlanet.ProjectStorage.data.Projects.p1.ProjectName).toBe("aaa-renamed");
            expect(localPlanet.projects[0][0]).toBe("p1");
        });

        it("reorders cards when leaving the rename input after selecting A-Z without re-selecting", () => {
            jest.useFakeTimers();
            const PrevLocalCard = global.LocalCard;
            const { LocalCard: RealLocalCard } = jest.requireActual("../LocalCard");
            global.LocalCard = RealLocalCard;

            try {
                mockPlanet.LocalPlanet = localPlanet;
                mockPlanet.ProjectStorage.ImageDataURL = "images/default.png";
                mockPlanet.ProjectStorage.renameProject = jest.fn((id, name) => {
                    mockPlanet.ProjectStorage.data.Projects[id].ProjectName = name;
                });
                mockPlanet.ProjectStorage.data.Projects = {
                    alphaId: {
                        ProjectName: "Alpha",
                        DateLastModified: 100,
                        ProjectData: "d1",
                        PublishedData: null
                    },
                    betaId: {
                        ProjectName: "Beta",
                        DateLastModified: 200,
                        ProjectData: "d2",
                        PublishedData: null
                    }
                };

                localPlanet.init();
                localPlanet.setSortOrder("ALPHABETICAL");

                const getRenderedNames = () =>
                    Array.from(document.querySelectorAll("#local-projects .card-title")).map(
                        el => el.value
                    );

                expect(getRenderedNames()).toEqual(["Alpha", "Beta"]);

                const alphaInput = document.getElementById("local-project-input-alphaId");
                alphaInput.value = "Zulu";
                alphaInput.dispatchEvent(new Event("input"));

                // Even after the 400ms save debounce fires, cards must not reorder while typing
                jest.advanceTimersByTime(400);
                expect(mockPlanet.ProjectStorage.renameProject).toHaveBeenCalledWith(
                    "alphaId",
                    "Zulu"
                );
                expect(getRenderedNames()).toEqual(["Zulu", "Beta"]);

                // Leaving the input re-applies the active A-Z sort without changing the selector
                alphaInput.dispatchEvent(new Event("blur"));
                jest.runOnlyPendingTimers();
                expect(getRenderedNames()).toEqual(["Beta", "Zulu"]);
            } finally {
                global.LocalCard = PrevLocalCard;
                jest.useRealTimers();
            }
        });

        it("defers card reorder on blur until a pressed card button click completes", () => {
            jest.useFakeTimers();
            const PrevLocalCard = global.LocalCard;
            const { LocalCard: RealLocalCard } = jest.requireActual("../LocalCard");
            global.LocalCard = RealLocalCard;

            try {
                mockPlanet.LocalPlanet = localPlanet;
                mockPlanet.ProjectStorage.ImageDataURL = "images/default.png";
                mockPlanet.ProjectStorage.renameProject = jest.fn((id, name) => {
                    mockPlanet.ProjectStorage.data.Projects[id].ProjectName = name;
                });
                mockPlanet.SaveInterface = { saveHTML: jest.fn(), showToast: jest.fn() };
                mockPlanet.ProjectStorage.data.Projects = {
                    alphaId: {
                        ProjectName: "Alpha",
                        DateLastModified: 100,
                        ProjectData: "d1",
                        PublishedData: null
                    },
                    betaId: {
                        ProjectName: "Beta",
                        DateLastModified: 200,
                        ProjectData: "d2",
                        PublishedData: null
                    }
                };

                localPlanet.init();
                localPlanet.setSortOrder("ALPHABETICAL");

                const getRenderedNames = () =>
                    Array.from(document.querySelectorAll("#local-projects .card-title")).map(
                        el => el.value
                    );

                const alphaInput = document.getElementById("local-project-input-alphaId");
                const downloadBtn = document.getElementById("local-project-download-alphaId");

                alphaInput.value = "Zulu";
                alphaInput.dispatchEvent(new Event("input"));

                // Simulate clicking Download while the name input still has focus:
                // mousedown -> blur -> mouseup -> click
                downloadBtn.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                alphaInput.dispatchEvent(new Event("blur"));

                // Card DOM must still be intact so the impending click hits the same element
                expect(document.getElementById("local-project-download-alphaId")).toBe(downloadBtn);
                expect(getRenderedNames()).toEqual(["Zulu", "Beta"]);

                downloadBtn.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                downloadBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
                expect(mockPlanet.SaveInterface.saveHTML).toHaveBeenCalledWith(
                    "Zulu",
                    "d1",
                    "images/default.png",
                    null
                );

                // After the click completes, the deferred reorder runs
                jest.runOnlyPendingTimers();
                expect(getRenderedNames()).toEqual(["Beta", "Zulu"]);
            } finally {
                global.LocalCard = PrevLocalCard;
                jest.useRealTimers();
            }
        });

        it("reorders on Tab after clicking and editing a name input", () => {
            jest.useFakeTimers();
            const PrevLocalCard = global.LocalCard;
            const { LocalCard: RealLocalCard } = jest.requireActual("../LocalCard");
            global.LocalCard = RealLocalCard;

            try {
                mockPlanet.LocalPlanet = localPlanet;
                mockPlanet.ProjectStorage.ImageDataURL = "images/default.png";
                mockPlanet.ProjectStorage.renameProject = jest.fn((id, name) => {
                    mockPlanet.ProjectStorage.data.Projects[id].ProjectName = name;
                });
                mockPlanet.ProjectStorage.data.Projects = {
                    alphaId: {
                        ProjectName: "Alpha",
                        DateLastModified: 100,
                        ProjectData: "d1",
                        PublishedData: null
                    },
                    betaId: {
                        ProjectName: "Beta",
                        DateLastModified: 200,
                        ProjectData: "d2",
                        PublishedData: null
                    }
                };

                localPlanet.init();
                localPlanet.setSortOrder("ALPHABETICAL");

                const getRenderedNames = () =>
                    Array.from(document.querySelectorAll("#local-projects .card-title")).map(
                        el => el.value
                    );

                const alphaInput = document.getElementById("local-project-input-alphaId");

                // Click & release the name input, edit, then Tab out (blur without a new mouseup)
                alphaInput.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                alphaInput.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
                alphaInput.value = "Zulu";
                alphaInput.dispatchEvent(new Event("input"));
                alphaInput.dispatchEvent(new Event("blur"));

                jest.runOnlyPendingTimers();
                expect(getRenderedNames()).toEqual(["Beta", "Zulu"]);
            } finally {
                global.LocalCard = PrevLocalCard;
                jest.useRealTimers();
            }
        });

        it("defers reorder while another project-name input has focus", () => {
            jest.useFakeTimers();
            const PrevLocalCard = global.LocalCard;
            const { LocalCard: RealLocalCard } = jest.requireActual("../LocalCard");
            global.LocalCard = RealLocalCard;

            try {
                mockPlanet.LocalPlanet = localPlanet;
                mockPlanet.ProjectStorage.ImageDataURL = "images/default.png";
                mockPlanet.ProjectStorage.renameProject = jest.fn((id, name) => {
                    mockPlanet.ProjectStorage.data.Projects[id].ProjectName = name;
                });
                mockPlanet.ProjectStorage.data.Projects = {
                    alphaId: {
                        ProjectName: "Alpha",
                        DateLastModified: 100,
                        ProjectData: "d1",
                        PublishedData: null
                    },
                    betaId: {
                        ProjectName: "Beta",
                        DateLastModified: 200,
                        ProjectData: "d2",
                        PublishedData: null
                    }
                };

                localPlanet.init();
                localPlanet.setSortOrder("ALPHABETICAL");

                const getRenderedNames = () =>
                    Array.from(document.querySelectorAll("#local-projects .card-title")).map(
                        el => el.value
                    );

                const alphaInput = document.getElementById("local-project-input-alphaId");
                const betaInput = document.getElementById("local-project-input-betaId");

                alphaInput.value = "Zulu";
                alphaInput.dispatchEvent(new Event("input"));

                // Focus moves directly to Beta's name input before Alpha's deferred reorder runs
                betaInput.focus();
                alphaInput.dispatchEvent(new Event("blur"));
                jest.runOnlyPendingTimers();

                // Beta's input must remain intact and focused
                expect(document.activeElement).toBe(betaInput);
                expect(getRenderedNames()).toEqual(["Zulu", "Beta"]);

                // Once Beta's input blurs, the deferred reorder completes
                betaInput.blur();
                betaInput.dispatchEvent(new Event("blur"));
                jest.runOnlyPendingTimers();
                expect(getRenderedNames()).toEqual(["Beta", "Zulu"]);
            } finally {
                global.LocalCard = PrevLocalCard;
                jest.useRealTimers();
            }
        });

        it("preserves deferred reorder across Tab -> Shift+Tab -> Tab back to the edited input", () => {
            jest.useFakeTimers();
            const PrevLocalCard = global.LocalCard;
            const { LocalCard: RealLocalCard } = jest.requireActual("../LocalCard");
            global.LocalCard = RealLocalCard;

            try {
                mockPlanet.LocalPlanet = localPlanet;
                mockPlanet.ProjectStorage.ImageDataURL = "images/default.png";
                mockPlanet.ProjectStorage.renameProject = jest.fn((id, name) => {
                    mockPlanet.ProjectStorage.data.Projects[id].ProjectName = name;
                });
                mockPlanet.ProjectStorage.data.Projects = {
                    alphaId: {
                        ProjectName: "Alpha",
                        DateLastModified: 100,
                        ProjectData: "d1",
                        PublishedData: null
                    },
                    betaId: {
                        ProjectName: "Beta",
                        DateLastModified: 200,
                        ProjectData: "d2",
                        PublishedData: null
                    }
                };

                localPlanet.init();
                localPlanet.setSortOrder("ALPHABETICAL");

                const getRenderedNames = () =>
                    Array.from(document.querySelectorAll("#local-projects .card-title")).map(
                        el => el.value
                    );

                const alphaInput = document.getElementById("local-project-input-alphaId");
                const betaInput = document.getElementById("local-project-input-betaId");

                // 1. Rename Alpha -> Zulu and Tab to Beta
                alphaInput.value = "Zulu";
                alphaInput.dispatchEvent(new Event("input"));
                betaInput.focus();
                alphaInput.dispatchEvent(new Event("blur"));
                jest.runOnlyPendingTimers();
                expect(getRenderedNames()).toEqual(["Zulu", "Beta"]);

                // 2. Shift+Tab back to Alpha without editing again
                alphaInput.focus();
                betaInput.dispatchEvent(new Event("blur"));
                jest.runOnlyPendingTimers();
                expect(document.activeElement).toBe(alphaInput);
                expect(getRenderedNames()).toEqual(["Zulu", "Beta"]);

                // 3. Tab away from Alpha; the preserved reorder must now run
                alphaInput.blur();
                alphaInput.dispatchEvent(new Event("blur"));
                jest.runOnlyPendingTimers();
                expect(getRenderedNames()).toEqual(["Beta", "Zulu"]);
            } finally {
                global.LocalCard = PrevLocalCard;
                jest.useRealTimers();
            }
        });
    });
});
