/**
 * MusicBlocks v3.4.1
 *
 * @author Sapnil Biswas
 *
 * @copyright 2026 Music Blocks contributors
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

// LocalCard uses _() for its template strings at construction time
global._ = jest.fn(str => str);

const { LocalCard } = require("../LocalCard");

/**
 * Build a minimal mock Planet that LocalCard needs.
 */
function makeMockPlanet(overrides = {}) {
    return {
        IsMusicBlocks: 1,
        ProjectStorage: {
            ImageDataURL: "images/default.png",
            renameProject: jest.fn(),
            initialiseNewProject: jest.fn(),
            addPublishedData: jest.fn().mockResolvedValue(),
            addGitRepoData: jest.fn().mockResolvedValue()
        },
        SaveInterface: {
            saveHTML: jest.fn(),
            showToast: jest.fn()
        },
        LocalPlanet: {
            ProjectTable: {},
            openProject: jest.fn(),
            mergeProject: jest.fn(),
            openDeleteModal: jest.fn(),
            Publisher: { open: jest.fn() },
            updateProjects: jest.fn()
        },
        GlobalPlanet: {
            cache: {},
            refreshProjects: jest.fn(),
            forceAddToCache: jest.fn(),
            ProjectViewer: { open: jest.fn() }
        },
        ServerInterface: {
            ownsRepo: jest.fn().mockReturnValue(true),
            toggleProjectVisibility: jest.fn()
        },
        ...overrides
    };
}

/**
 * Minimal project data for a card.
 */
function makeProjectData(overrides = {}) {
    return {
        ProjectName: "My Project",
        ProjectData: "<xml/>",
        ProjectImage: null,
        PublishedData: null,
        ...overrides
    };
}

describe("LocalCard", () => {
    let planet;

    beforeEach(() => {
        jest.clearAllMocks();
        planet = makeMockPlanet();

        // Provide the DOM container that render() appends cards to
        document.body.innerHTML = `
            <div id="local-projects"></div>
            <div id="global-tab"></div>
            <div id="unpublisher-title"></div>
            <button id="unpublisher-button"></button>
        `;
    });

    // ─── constructor ────────────────────────────────────────────────────────────

    describe("constructor", () => {
        it("should initialise all properties to defaults", () => {
            const card = new LocalCard(planet);

            expect(card.Planet).toBe(planet);
            expect(card.id).toBeNull();
            expect(card.ProjectData).toBeNull();
            expect(card.PlaceholderMBImage).toBe("images/mbgraphic.png");
            expect(card.PlaceholderTBImage).toBe("images/tbgraphic.png");
            expect(card.CopySuffix).toBe("(Copy)");
        });

        it("should build the renderData template containing {ID} placeholders", () => {
            const card = new LocalCard(planet);
            expect(card.renderData).toContain("{ID}");
        });

        it("should call _() for every translated string in the template", () => {
            new LocalCard(planet);
            // _ is called for "Copy", "View published project", "Publish project",
            // "Edit project", "Delete project", "Download project",
            // "Merge with current project", "Duplicate project"
            expect(global._).toHaveBeenCalledWith("Copy");
            expect(global._).toHaveBeenCalledWith("Edit project");
            expect(global._).toHaveBeenCalledWith("Delete project");
        });
    });

    // ─── init() ─────────────────────────────────────────────────────────────────

    describe("init()", () => {
        it("should set id and ProjectData from the ProjectTable", () => {
            const data = makeProjectData();
            planet.LocalPlanet.ProjectTable["proj1"] = data;

            const card = new LocalCard(planet);
            card.init("proj1");

            expect(card.id).toBe("proj1");
            expect(card.ProjectData).toBe(data);
        });
    });

    // ─── render() ───────────────────────────────────────────────────────────────

    describe("render()", () => {
        function prepareCard(id, projectOverrides = {}) {
            const data = makeProjectData(projectOverrides);
            planet.LocalPlanet.ProjectTable[id] = data;

            const card = new LocalCard(planet);
            card.init(id);
            return card;
        }

        it("should append a card element to #local-projects", () => {
            const card = prepareCard("p1");
            card.render();

            expect(document.getElementById("local-projects").children.length).toBe(1);
        });

        it("should use the placeholder MB image when ProjectImage is null and IsMusicBlocks=1", () => {
            const card = prepareCard("p2", { ProjectImage: null });
            card.render();

            const img = document.querySelector("#local-projects img.project-card-image");
            expect(img.src).toContain("mbgraphic.png");
        });

        it("should use the placeholder MB image when IsMusicBlocks is boolean true (regression: true !== 1)", () => {
            planet.IsMusicBlocks = true;
            const card = prepareCard("p2b", { ProjectImage: null });
            card.render();

            const img = document.querySelector("#local-projects img.project-card-image");
            expect(img.src).toContain("mbgraphic.png");
        });

        it("should use the placeholder TB image when IsMusicBlocks is not 1", () => {
            planet.IsMusicBlocks = 0;
            const card = prepareCard("p3", { ProjectImage: null });
            card.render();

            const img = document.querySelector("#local-projects img.project-card-image");
            expect(img.src).toContain("tbgraphic.png");
        });

        it("should use ProjectImage as src when it is not null", () => {
            const card = prepareCard("p4", { ProjectImage: "data:image/png;base64,abc" });
            card.render();

            const img = document.querySelector("#local-projects img.project-card-image");
            expect(img.src).toBe("data:image/png;base64,abc");
        });

        it("should use placeholder when ProjectImage is undefined, empty string, or whitespace-only", () => {
            const cardUndefined = prepareCard("p-undef", { ProjectImage: undefined });
            cardUndefined.render();
            const imgUndef = document.getElementById("local-project-image-p-undef");
            expect(imgUndef.src).toContain("mbgraphic.png");

            const cardEmpty = prepareCard("p-empty", { ProjectImage: "" });
            cardEmpty.render();
            const imgEmpty = document.getElementById("local-project-image-p-empty");
            expect(imgEmpty.src).toContain("mbgraphic.png");

            const cardWhitespace = prepareCard("p-space", { ProjectImage: "   " });
            cardWhitespace.render();
            const imgSpace = document.getElementById("local-project-image-p-space");
            expect(imgSpace.src).toContain("mbgraphic.png");
        });

        it("should fall back to placeholder when malformed nonempty image triggers onerror and guard against infinite loops", () => {
            const cardMalformed = prepareCard("p-malformed", {
                ProjectImage: "malformed-invalid-data-uri"
            });
            cardMalformed.render();
            const img = document.getElementById("local-project-image-p-malformed");
            expect(img.src).toContain("malformed-invalid-data-uri");

            // Simulate browser failing to decode/load the malformed image
            expect(typeof img.onerror).toBe("function");
            img.onerror();

            // Fallback rendered
            expect(img.src).toContain("mbgraphic.png");
            // Invariant: onerror is nullified to prevent infinite error loops if placeholder fails
            expect(img.onerror).toBeNull();
        });

        it("should set input value to the project name", () => {
            const card = prepareCard("p5", { ProjectName: "Cool Song" });
            card.render();

            const input = document.querySelector("#local-projects input.card-title");
            expect(input.value).toBe("Cool Song");
        });

        it("should call openProject when the edit button is clicked", () => {
            const card = prepareCard("p6");
            card.render();

            document.getElementById("local-project-edit-p6").click();
            expect(planet.LocalPlanet.openProject).toHaveBeenCalledWith("p6");
        });

        it("should call openProject when the image is clicked", () => {
            const card = prepareCard("p7");
            card.render();

            document.getElementById("local-project-image-p7").click();
            expect(planet.LocalPlanet.openProject).toHaveBeenCalledWith("p7");
        });

        it("should call mergeProject when the merge button is clicked", () => {
            const card = prepareCard("p8");
            card.render();

            document.getElementById("local-project-merge-p8").click();
            expect(planet.LocalPlanet.mergeProject).toHaveBeenCalledWith("p8");
        });

        it("should call openDeleteModal when the delete button is clicked", () => {
            const card = prepareCard("p9");
            card.render();

            document.getElementById("local-project-delete-p9").click();
            expect(planet.LocalPlanet.openDeleteModal).toHaveBeenCalledWith("p9");
        });

        it("should call Publisher.open when the publish button is clicked", () => {
            const card = prepareCard("p10");
            card.render();

            document.getElementById("local-project-publish-p10").click();
            expect(planet.LocalPlanet.Publisher.open).toHaveBeenCalledWith("p10");
        });

        it("shows unpublish in the publish position and updates local state on success", async () => {
            const card = prepareCard("published", {
                GitRepoData: {
                    repoName: "repo",
                    description: "Previous",
                    tags: ["old"],
                    hashedKey: "key"
                },
                PublishedData: {
                    repoName: "repo",
                    ProjectDescription: "Description",
                    ProjectTags: []
                }
            });
            const originalJQuery = global.jQuery;
            global.jQuery = jest.fn(() => ({ modal: jest.fn() }));

            try {
                card.render();
                const button = document.getElementById("local-project-publish-published");
                expect(button.querySelector("i").textContent).toBe("cloud_off");
                expect(button.dataset.tooltip).toBe("Unpublish project");
                button.click();
                expect(planet.LocalPlanet.Publisher.open).not.toHaveBeenCalled();
                document.getElementById("unpublisher-button").click();
                expect(planet.ServerInterface.toggleProjectVisibility).toHaveBeenCalledWith(
                    "repo",
                    false,
                    expect.any(Function)
                );

                await planet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({
                    success: true
                });
                expect(planet.ProjectStorage.addPublishedData).toHaveBeenCalledWith(
                    "published",
                    null
                );
                expect(planet.ProjectStorage.addGitRepoData).toHaveBeenCalledWith(
                    "published",
                    "repo",
                    "Description",
                    [],
                    "key"
                );
                expect(planet.LocalPlanet.updateProjects).toHaveBeenCalled();
                expect(planet.SaveInterface.showToast).toHaveBeenCalledWith("Project unpublished.");
            } finally {
                global.jQuery = originalJQuery;
            }
        });

        it.each([
            [false, 1],
            [true, 0]
        ])(
            "matches the server when republished during the request (visible=%s)",
            async (visible, cleared) => {
                const card = prepareCard("published", { PublishedData: { repoName: "repo" } });
                const originalJQuery = global.jQuery;
                global.jQuery = jest.fn(() => ({ modal: jest.fn() }));

                try {
                    card.unpublish();
                    document.getElementById("unpublisher-button").click();
                    planet.LocalPlanet.ProjectTable.published.PublishedData = { repoName: "repo" };
                    await planet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({
                        success: true,
                        visible
                    });
                    expect(planet.ProjectStorage.addPublishedData).toHaveBeenCalledTimes(cleared);
                    expect(planet.SaveInterface.showToast.mock.calls).toEqual([
                        visible
                            ? ["Could not unpublish project. Please try again.", true]
                            : ["Project unpublished."]
                    ]);
                    expect(planet.GlobalPlanet.refreshProjects).toHaveBeenCalledTimes(1);
                } finally {
                    global.jQuery = originalJQuery;
                }
            }
        );

        it("warns when the saved metadata could not be cleared", async () => {
            const card = prepareCard("published", { PublishedData: { repoName: "repo" } });
            const originalJQuery = global.jQuery;
            global.jQuery = jest.fn(() => ({ modal: jest.fn() }));
            const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

            try {
                card.unpublish();
                document.getElementById("unpublisher-button").click();
                await planet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({
                    success: true,
                    cacheCleared: false
                });
                expect(planet.ProjectStorage.addPublishedData).toHaveBeenCalledWith(
                    "published",
                    null
                );
                expect(planet.SaveInterface.showToast).toHaveBeenCalledWith(
                    "Project unpublished, but the change could not be saved on this device.",
                    true
                );
            } finally {
                consoleError.mockRestore();
                global.jQuery = originalJQuery;
            }
        });

        it("shows an error when the browser lacks the ownership key", () => {
            planet.ServerInterface.ownsRepo.mockReturnValue(false);
            const card = prepareCard("published", { PublishedData: { repoName: "repo" } });
            card.render();
            document.getElementById("local-project-publish-published").click();

            expect(planet.SaveInterface.showToast).toHaveBeenCalledWith(
                "You do not have permission to unpublish this project from this browser.",
                true
            );
            expect(planet.ServerInterface.toggleProjectVisibility).not.toHaveBeenCalled();
        });

        it.each([false, true])(
            "skips writes to a deleted project (during save=%s)",
            async duringSave => {
                const card = prepareCard("published", { PublishedData: { repoName: "repo" } });
                const originalJQuery = global.jQuery;
                global.jQuery = jest.fn(() => ({ modal: jest.fn() }));
                const deleteProject = () => {
                    delete planet.LocalPlanet.ProjectTable.published;
                };
                planet.ProjectStorage.addGitRepoData.mockImplementation(async () =>
                    deleteProject()
                );

                try {
                    card.unpublish();
                    document.getElementById("unpublisher-button").click();
                    if (!duringSave) deleteProject();
                    await planet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({
                        success: true
                    });

                    expect(planet.ProjectStorage.addGitRepoData).toHaveBeenCalledTimes(
                        duringSave ? 1 : 0
                    );
                    expect(planet.ProjectStorage.addPublishedData).not.toHaveBeenCalled();
                    expect(planet.GlobalPlanet.refreshProjects).toHaveBeenCalled();
                } finally {
                    global.jQuery = originalJQuery;
                }
            }
        );

        it.each([
            [false, "Could not unpublish project. Please try again."],
            [true, "Project unpublished, but the change could not be saved on this device."]
        ])("shows error feedback when the server reports success=%s", async (success, message) => {
            const card = prepareCard("published", { PublishedData: { repoName: "repo" } });
            const originalJQuery = global.jQuery;
            global.jQuery = jest.fn(() => ({ modal: jest.fn() }));
            const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
            planet.ProjectStorage.addGitRepoData.mockRejectedValue(new Error("Write failed"));

            try {
                card.unpublish();
                document.getElementById("unpublisher-button").click();
                await planet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({ success });
                expect(planet.SaveInterface.showToast).toHaveBeenCalledWith(message, true);
                expect(planet.ProjectStorage.addPublishedData).not.toHaveBeenCalled();
            } finally {
                consoleError.mockRestore();
                global.jQuery = originalJQuery;
            }
        });

        it("should call renameProject when the name input changes (after debounce)", () => {
            jest.useFakeTimers();
            const card = prepareCard("p11");
            card.render();

            const input = document.getElementById("local-project-input-p11");
            input.value = "New Name";
            input.dispatchEvent(new Event("input"));

            expect(planet.ProjectStorage.renameProject).not.toHaveBeenCalled();

            jest.advanceTimersByTime(400);

            expect(planet.ProjectStorage.renameProject).toHaveBeenCalledWith("p11", "New Name");
            jest.useRealTimers();
        });

        it("should show the cloud icon and call forceAddToCache when PublishedData exists", () => {
            const card = prepareCard("p12", {
                PublishedData: { ProjectDescription: "A desc" }
            });
            card.render();

            const cloud = document.getElementById("local-project-cloud-p12");
            expect(cloud.style.display).toBe("inline-flex");

            cloud.click();
            expect(planet.GlobalPlanet.forceAddToCache).toHaveBeenCalledWith(
                "p12",
                expect.any(Function)
            );
        });

        it("should not open the viewer when the project could not be loaded", () => {
            const card = prepareCard("p14", { PublishedData: { repoName: "repo" } });
            card.render();
            document.body.insertAdjacentHTML("beforeend", '<a id="global-tab"></a>');
            // An older entry must not be shown when the refresh fails.
            planet.GlobalPlanet.cache.repo = { visible: 1 };
            planet.GlobalPlanet.forceAddToCache.mockImplementation((id, cb) => cb(false));
            document.getElementById("local-project-cloud-p14").click();

            expect(planet.GlobalPlanet.ProjectViewer.open).not.toHaveBeenCalled();
            expect(planet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Could not load project. Please check your connection and try again.",
                true
            );
        });

        it("should invoke ProjectViewer.open inside forceAddToCache callback", () => {
            const card = prepareCard("p13", {
                PublishedData: { ProjectDescription: "desc" }
            });
            // Make forceAddToCache immediately invoke its callback
            planet.GlobalPlanet.forceAddToCache.mockImplementation((id, cb) => cb(true));

            card.render();
            document.getElementById("local-project-cloud-p13").click();

            expect(planet.GlobalPlanet.ProjectViewer.open).toHaveBeenCalledWith("p13");
        });

        it("sanitizes malicious project IDs to prevent DOM XSS", () => {
            const xssId = 'evil"><img src="x" onerror="alert(1)"><div data-x="';
            const card = prepareCard(xssId, { ProjectName: "Evil Local" });
            card.render();

            const container = document.getElementById("local-projects");
            expect(container.querySelectorAll('img[src="x"]')).toHaveLength(0);
            expect(container.querySelectorAll("[onerror]")).toHaveLength(0);
            expect(document.getElementById(`local-project-input-${xssId}`).value).toBe(
                "Evil Local"
            );
        });

        it("preserves regex replacement tokens like $& literally in project IDs", () => {
            const dollarId = "proj$&1";
            const card = prepareCard(dollarId, { ProjectName: "Dollar Local" });
            card.render();

            expect(document.getElementById(`local-project-input-${dollarId}`).value).toBe(
                "Dollar Local"
            );
        });
    });

    // ─── download() ─────────────────────────────────────────────────────────────

    describe("download()", () => {
        it("should call saveHTML with project image when ProjectImage is not null", () => {
            const data = makeProjectData({
                ProjectImage: "data:image/png;base64,xyz",
                PublishedData: { ProjectDescription: "my description" }
            });
            planet.LocalPlanet.ProjectTable["dl1"] = data;

            const card = new LocalCard(planet);
            card.init("dl1");
            card.download();

            expect(planet.SaveInterface.saveHTML).toHaveBeenCalledWith(
                "My Project",
                "<xml/>",
                "data:image/png;base64,xyz",
                "my description"
            );
        });

        it("should fall back to ImageDataURL when ProjectImage is null", () => {
            const data = makeProjectData({ ProjectImage: null, PublishedData: null });
            planet.LocalPlanet.ProjectTable["dl2"] = data;

            const card = new LocalCard(planet);
            card.init("dl2");
            card.download();

            expect(planet.SaveInterface.saveHTML).toHaveBeenCalledWith(
                "My Project",
                "<xml/>",
                "images/default.png",
                null
            );
        });

        it("should fall back to ImageDataURL when ProjectImage is empty string or whitespace", () => {
            const data = makeProjectData({ ProjectImage: "   ", PublishedData: null });
            planet.LocalPlanet.ProjectTable["dl3"] = data;

            const card = new LocalCard(planet);
            card.init("dl3");
            card.download();

            expect(planet.SaveInterface.saveHTML).toHaveBeenCalledWith(
                "My Project",
                "<xml/>",
                "images/default.png",
                null
            );
        });
    });

    // ─── duplicate() ────────────────────────────────────────────────────────────

    describe("duplicate()", () => {
        it("should call initialiseNewProject with suffixed name and then updateProjects", () => {
            const data = makeProjectData({ ProjectImage: "img.png" });
            planet.LocalPlanet.ProjectTable["dup1"] = data;

            const card = new LocalCard(planet);
            card.init("dup1");
            card.duplicate();

            expect(planet.ProjectStorage.initialiseNewProject).toHaveBeenCalledWith(
                "My Project (Copy)",
                "<xml/>",
                "img.png",
                null,
                { makeCurrent: false }
            );
            expect(planet.LocalPlanet.updateProjects).toHaveBeenCalled();
        });

        it("should call duplicate() via the download button click path", () => {
            const data = makeProjectData({ ProjectImage: null, PublishedData: null });
            planet.LocalPlanet.ProjectTable["dup2"] = data;

            const card = new LocalCard(planet);
            card.init("dup2");
            card.render();

            document.getElementById("local-project-download-dup2").click();
            // download button → calls download(), not duplicate() – separate path
            expect(planet.SaveInterface.saveHTML).toHaveBeenCalled();
        });

        it("should call duplicate() when the duplicate button is clicked", () => {
            const data = makeProjectData({ ProjectImage: null, PublishedData: null });
            planet.LocalPlanet.ProjectTable["dup3"] = data;

            const card = new LocalCard(planet);
            card.init("dup3");
            card.render();

            document.getElementById("local-project-duplicate-dup3").click();
            expect(planet.ProjectStorage.initialiseNewProject).toHaveBeenCalled();
            expect(planet.LocalPlanet.updateProjects).toHaveBeenCalled();
        });
    });

    // ─── duplicate() then closing the Planet, with the real classes ──────────────

    describe("duplicate() and Planet.closeButton()", () => {
        it("keeps the open project after duplicating another one", async () => {
            const ProjectStorage = require("../ProjectStorage");
            const { Planet } = require("../Planet");
            const store = {};
            const realPlanet = new Planet(true, {});
            realPlanet.planetClose = jest.fn();
            realPlanet.loadNewProject = jest.fn();
            realPlanet.loadProjectFromData = jest.fn();
            realPlanet.ProjectStorage = new ProjectStorage(realPlanet);
            realPlanet.ProjectStorage.LocalStorage = {
                setItem: async (k, v) => {
                    store[k] = v;
                },
                getItem: async k => store[k] ?? null
            };
            realPlanet.ProjectStorage.data = {
                CurrentProject: "editing",
                Projects: {
                    editing: { ProjectName: "Editing", ProjectData: "[EDITING]" },
                    other: { ProjectName: "Other", ProjectData: "[OTHER]" }
                }
            };
            realPlanet.ProjectStorage.fireDataLoaded();
            realPlanet.LocalPlanet = {
                ProjectTable: realPlanet.ProjectStorage.data.Projects,
                updateProjects: jest.fn()
            };
            realPlanet.oldCurrentProjectID = "editing";

            const card = new LocalCard(realPlanet);
            card.init("other");
            card.duplicate();
            await realPlanet.closeButton();

            expect(realPlanet.ProjectStorage.getCurrentProjectID()).toBe("editing");
            expect(realPlanet.loadProjectFromData).not.toHaveBeenCalled();
            expect(realPlanet.planetClose).toHaveBeenCalled();
            expect(Object.keys(realPlanet.ProjectStorage.data.Projects)).toHaveLength(3);
        });
    });
});
