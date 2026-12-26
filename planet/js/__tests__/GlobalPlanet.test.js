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

global._ = jest.fn(str => str);
global.GlobalTag = jest.fn().mockImplementation(() => ({
    init: jest.fn(),
    select: jest.fn(),
    unselect: jest.fn(),
    selected: false,
    specialTag: false,
    id: null
}));
global.GlobalCard = jest.fn().mockImplementation(() => ({
    init: jest.fn(function (id) {
        this.id = id;
    }),
    render: jest.fn(),
    cleanup: jest.fn()
}));
global.jQuery = jest.fn(() => ({
    tooltip: jest.fn(),
    material_select: jest.fn(),
    siblings: jest.fn(() => ({
        on: jest.fn()
    }))
}));
global.debounce = jest.fn(fn => fn);
global.ProjectViewer = jest.fn().mockImplementation(() => ({
    init: jest.fn(),
    open: jest.fn(),
    destroy: jest.fn()
}));

const { GlobalPlanet } = require("../GlobalPlanet");

describe("GlobalPlanet", () => {
    let gp;
    let mockPlanet;

    beforeEach(() => {
        jest.clearAllMocks();
        document.body.innerHTML = `
            <div id="global-projects"></div>
            <div id="global-load" style="display:none;"></div>
            <div id="load-more-projects" style="display:none;"></div>
            <div id="tagscontainer" style="display:block;"></div>
            <select id="sort-select"><option value="RECENT">Recent</option></select>
            <input id="global-search" value="" />
            <button type="button" id="search-close" style="display:none;"></button>
            <div id="global-tab"></div>
            <div id="local-tab"></div>
            <div id="globaltitle"></div>
            <div id="globalcontents"></div>
        `;

        mockPlanet = {
            IsMusicBlocks: true,
            ConnectedToServer: true,
            TagsManifest: {
                1: { TagName: "Music", IsDisplayTag: "1" },
                2: { TagName: "Art", IsDisplayTag: "0" }
            },
            ServerInterface: {
                downloadProjectList: jest.fn(),
                searchProjects: jest.fn(),
                getProjectDetails: jest.fn(),
                downloadProject: jest.fn()
            },
            ProjectStorage: {
                decodeTB: jest.fn(data => data),
                initialiseNewProject: jest.fn(),
                getCurrentProjectName: jest.fn().mockReturnValue("My Project")
            },
            loadProjectFromData: jest.fn()
        };

        gp = new GlobalPlanet(mockPlanet);
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    describe("constructor", () => {
        it("should initialize with correct default values", () => {
            expect(gp.Planet).toBe(mockPlanet);
            expect(gp.ProjectViewer).toBeNull();
            expect(gp.tags).toEqual([]);
            expect(gp.defaultTag).toBe(false);
            expect(gp.searchMode).toBeNull();
            expect(gp.index).toBe(0);
            expect(gp.page).toBe(24);
            expect(gp.sortBy).toBeNull();
            expect(gp.cache).toEqual({});
            expect(gp.loadCount).toBe(0);
            expect(gp.cards).toEqual([]);
            expect(gp.loadButtonShown).toBe(true);
            expect(gp.searching).toBe(false);
            expect(gp.searchString).toBe("");
            expect(gp.oldSearchString).toBe("");
            expect(gp._offline).toBe(false);
        });

        it("should set remixPrefix from translation", () => {
            expect(gp.remixPrefix).toBe("Remix of");
        });
    });

    describe("init startup recovery", () => {
        it("preserves Global Planet controls when startup is offline and restores them later", () => {
            const globalContents = document.getElementById("globalcontents");
            globalContents.innerHTML = '<div id="preserved-control"></div>';

            mockPlanet.ConnectedToServer = false;

            gp.init();

            expect(globalContents.style.display).toBe("none");
            expect(document.getElementById("preserved-control")).not.toBeNull();
            expect(document.getElementById("global-startup-offline")).not.toBeNull();
            expect(document.getElementById("globaltitle").textContent).toBe(
                "Cannot connect to server"
            );

            mockPlanet.ConnectedToServer = true;

            jest.spyOn(gp, "initTagList").mockImplementation(() => {});

            gp.init();

            expect(globalContents.style.display).toBe("");
            expect(document.getElementById("global-startup-offline")).toBeNull();
            expect(document.getElementById("preserved-control")).not.toBeNull();
            expect(document.getElementById("globaltitle").textContent).toBe("Explore Projects");
        });
    });

    describe("recoverFromOffline", () => {
        it("refreshes projects when recovering from the offline state", () => {
            const refreshSpy = jest.spyOn(gp, "refreshProjects").mockImplementation(() => {});

            gp.throwOfflineError();

            expect(gp._offline).toBe(true);

            const recovered = gp.recoverFromOffline();

            expect(recovered).toBe(true);
            expect(gp._offline).toBe(false);
            expect(refreshSpy).toHaveBeenCalledTimes(1);
        });

        it("does not refresh projects when not in the offline state", () => {
            const refreshSpy = jest.spyOn(gp, "refreshProjects").mockImplementation(() => {});

            const recovered = gp.recoverFromOffline();

            expect(recovered).toBe(false);
            expect(refreshSpy).not.toHaveBeenCalled();
        });
    });

    describe("initTagList", () => {
        it("should read the selected sort option", () => {
            const sortSelect = document.getElementById("sort-select");
            sortSelect.value = "RECENT";

            gp.specialTags = [];
            jest.spyOn(gp, "refreshTagList").mockImplementation(() => {});

            gp.initTagList();

            expect(gp.sortBy).toBe("RECENT");
        });
    });

    describe("searchAllProjects", () => {
        it("should set searchMode to ALL_PROJECTS and call refreshProjects", () => {
            const spy = jest.spyOn(gp, "refreshProjects").mockImplementation(() => {});
            gp.searchAllProjects();
            expect(gp.searchMode).toBe("ALL_PROJECTS");
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });
    });

    describe("searchMyProjects", () => {
        it("should set searchMode to USER_PROJECTS and call refreshProjects", () => {
            const spy = jest.spyOn(gp, "refreshProjects").mockImplementation(() => {});
            gp.searchMyProjects();
            expect(gp.searchMode).toBe("USER_PROJECTS");
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });
    });

    describe("searchTags", () => {
        it("should set searchMode to JSON of tag IDs", () => {
            const spy = jest.spyOn(gp, "refreshProjects").mockImplementation(() => {});
            gp.searchTags(["1", "2"]);
            expect(gp.searchMode).toBe(JSON.stringify(["1", "2"]));
            spy.mockRestore();
        });
    });

    describe("refreshProjects", () => {
        it.each([true, false])("restores pagination after overlapping refreshes (%s)", more => {
            gp.cards = [{ id: "saved", cleanup: jest.fn() }];
            gp.index = 48;
            gp.loadButtonShown = more;
            gp.refreshProjects({ preserveCards: true });
            gp.refreshProjects({ preserveCards: true });
            const calls = mockPlanet.ServerInterface.downloadProjectList.mock.calls;
            calls[1][4]({ success: false });
            calls[0][4]({ success: true, data: [] });
            expect(gp.loadButtonShown).toBe(more);
            expect(gp.cards[0].id).toBe("saved");
            expect(gp.index).toBe(48);
        });

        it("allows retrying a page interrupted by a failed background refresh", () => {
            gp.cards = [{ id: "saved", cleanup: jest.fn() }];
            gp.index = 24;
            gp.loadMoreProjects();
            gp.refreshProjects({ preserveCards: true });
            const calls = mockPlanet.ServerInterface.downloadProjectList.mock.calls;
            calls[1][4]({ success: false });
            expect(gp.loadButtonShown).toBe(true);
            gp.loadMoreProjects();
            expect(calls[2].slice(2, 4)).toEqual([24, 49]);
        });

        it.each(["", "drums"])("keeps loaded pages if an edit refresh fails (%s)", query => {
            gp.oldSearchString = query;
            gp.index = 48;
            gp.loadButtonShown = true;
            const card = { id: "saved", cleanup: jest.fn() };
            gp.cards = [card];
            const grid = document.getElementById("global-projects");
            grid.textContent = "Saved song";
            gp.refreshProjects({ preserveCards: true });
            const api = mockPlanet.ServerInterface;
            const request = query ? api.searchProjects : api.downloadProjectList;
            expect(request.mock.calls[0].slice(2, 4)).toEqual([0, 25]);
            expect(grid.textContent).toBe("Saved song");
            request.mock.calls[0][4]({ success: false });
            expect(gp.cards).toEqual([card]);
            expect(card.cleanup).not.toHaveBeenCalled();
            expect(grid.textContent).toBe("Saved song");
            expect(gp.index).toBe(48);
            expect(gp.loadButtonShown).toBe(true);
            expect(document.getElementById("global-load").style.display).toBe("none");
        });

        it("replaces the previous pages only when the new first page arrives", () => {
            gp.index = 48;
            const card = { id: "saved", cleanup: jest.fn() };
            gp.cards = [card];
            gp.refreshProjects({ preserveCards: true });
            expect(card.cleanup).not.toHaveBeenCalled();
            gp.cache.updated = { ProjectLastUpdated: 3 };
            mockPlanet.ServerInterface.downloadProjectList.mock.calls[0][4]({
                success: true,
                data: [["updated", 3]]
            });
            expect(card.cleanup).toHaveBeenCalledTimes(1);
            expect(gp.cards.map(item => item.id)).toEqual(["updated"]);
            expect(gp.index).toBe(gp.page);
        });

        it("should reset index and clean up existing cards", () => {
            gp.index = 50;
            gp.cards = [{ cleanup: jest.fn() }];
            gp.searchMode = "ALL_PROJECTS";
            gp.refreshProjects();

            expect(gp.index).toBe(0);
            expect(gp.cards).toEqual([]);
        });

        it("should call downloadProjectList when no search string", () => {
            gp.oldSearchString = "";
            gp.searchMode = "ALL_PROJECTS";
            gp.sortBy = "RECENT";
            gp.refreshProjects();

            expect(mockPlanet.ServerInterface.downloadProjectList).toHaveBeenCalledWith(
                "ALL_PROJECTS",
                "RECENT",
                0,
                25,
                expect.any(Function)
            );
        });

        it("should call searchProjects when search string exists", () => {
            gp.oldSearchString = "test query";
            gp.searchMode = "ALL_PROJECTS";
            gp.sortBy = "RECENT";
            gp.refreshProjects();

            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledWith(
                "test query",
                "RECENT",
                0,
                25,
                expect.any(Function)
            );
        });

        it("ignores a delayed search failure after a reconnect refresh", () => {
            const callbacks = [];

            mockPlanet.ServerInterface.searchProjects.mockImplementation(
                (_query, _sort, _start, _end, callback) => {
                    callbacks.push(callback);
                }
            );

            gp.oldSearchString = "hello";
            gp.searchString = "hello";
            gp.sortBy = "RECENT";

            // Original request starts before reconnect.
            gp.refreshProjects();
            const firstRequestId = gp._requestId;

            // Reconnect triggers a fresh request.
            gp.refreshProjects();

            expect(gp._requestId).toBe(firstRequestId + 1);
            expect(callbacks).toHaveLength(2);

            // Original request reports failure after reconnect.
            callbacks[0]({ success: false });

            expect(gp._offline).toBe(false);
            expect(document.getElementById("global-projects").textContent).not.toContain(
                "Feature unavailable"
            );

            // The new request completes successfully.
            callbacks[1]({ success: true, data: [] });

            expect(gp._offline).toBe(false);
            expect(document.getElementById("global-projects").textContent).toContain(
                "No results found."
            );
        });

        it("requests another recovery attempt when the project list fails", () => {
            const scheduleRetry = jest.fn();
            mockPlanet._scheduleReconnectRetry = scheduleRetry;

            gp.refreshProjects();

            const callback = mockPlanet.ServerInterface.downloadProjectList.mock.calls[0][4];

            callback({ success: false });

            expect(gp._offline).toBe(true);
            expect(scheduleRetry).toHaveBeenCalledTimes(1);
        });
    });

    describe("_cleanupCards", () => {
        it("should call cleanup on each card and reset the array", () => {
            const mockCard1 = { cleanup: jest.fn() };
            const mockCard2 = { cleanup: jest.fn() };
            gp.cards = [mockCard1, mockCard2];

            gp._cleanupCards();

            expect(mockCard1.cleanup).toHaveBeenCalled();
            expect(mockCard2.cleanup).toHaveBeenCalled();
            expect(gp.cards).toEqual([]);
        });

        it("should handle cards without cleanup method", () => {
            gp.cards = [{ noCleanup: true }, null];
            expect(() => gp._cleanupCards()).not.toThrow();
            expect(gp.cards).toEqual([]);
        });

        it("should handle non-array cards gracefully", () => {
            gp.cards = null;
            expect(() => gp._cleanupCards()).not.toThrow();
        });
    });

    describe("render", () => {
        it("refetches stale display metadata for an owned project without a timestamp", () => {
            gp.searchMode = "USER_PROJECTS";
            gp.cache.repo = { visible: 1, ProjectLastUpdated: null, metadataStale: true };
            gp.addProjects([["repo", null]]);
            expect(mockPlanet.ServerInterface.getProjectDetails).toHaveBeenCalledWith(
                "repo",
                expect.any(Function)
            );
        });

        it("replaces an overlapping card in place only for a newer version", () => {
            gp.cache = { repo: { ProjectLastUpdated: 2 }, other: {} };
            gp.render([
                ["repo", 2],
                ["other", 1]
            ]);
            const [original, other] = gp.cards;
            original.ProjectData = gp.cache.repo;
            original.element = document.createElement("div");
            gp.render([["repo", 2]]);
            expect(original.cleanup).not.toHaveBeenCalled();
            gp.cache.repo = { ProjectLastUpdated: 3 };
            gp.render([["repo", 3]]);
            expect(original.cleanup).toHaveBeenCalledTimes(1);
            expect(gp.cards).toHaveLength(2);
            expect(gp.cards[1]).toBe(other);
            const replacement = gp.cards[0];
            expect(replacement.init).toHaveBeenCalledWith("repo");
            expect(replacement.render).toHaveBeenCalledWith(original.element);
            replacement.ProjectData = gp.cache.repo;
            gp.cache.repo = { ProjectLastUpdated: 1 };
            gp.render([["repo", 1]]);
            expect(gp.cards[0]).toBe(replacement);
        });

        it("keeps backend order and removes duplicates within and across pages", () => {
            gp.cache = { older: {}, newer: {}, third: {} };
            gp.render([
                ["older", 3],
                ["older", 3],
                ["newer", 2]
            ]);
            gp.render([
                ["newer", 2],
                ["third", 1]
            ]);
            expect(gp.cards.map(card => card.id)).toEqual(["older", "newer", "third"]);
            expect(global.GlobalCard).toHaveBeenCalledTimes(3);
        });

        it("advances past a duplicate-only page without clearing existing cards", () => {
            gp.cache = { repo: {} };
            gp.render([["repo", 1]]);
            const loadMore = jest.spyOn(gp, "loadMoreProjects").mockImplementation(() => {});
            gp.render([["repo", 1]], true);
            expect(gp.cards.map(card => card.id)).toEqual(["repo"]);
            expect(gp.index).toBe(gp.page * 2);
            expect(loadMore).toHaveBeenCalledTimes(1);
        });

        it("resets loaded pages and ignores an old page when an edited project moves first", () => {
            gp.sortBy = "RECENT";
            gp.searchMode = '["music"]';
            gp.cache = { older: { ProjectLastUpdated: 1 }, newer: { ProjectLastUpdated: 2 } };
            gp.render([
                ["newer", 2],
                ["older", 1]
            ]);
            const oldCards = [...gp.cards];
            gp.loadMoreProjects();
            const staleResponse = mockPlanet.ServerInterface.downloadProjectList.mock.calls[0][4];
            gp.refreshProjects();
            expect(gp.index).toBe(0);
            expect(gp.cards).toEqual([]);
            oldCards.forEach(card => expect(card.cleanup).toHaveBeenCalledTimes(1));
            expect(mockPlanet.ServerInterface.downloadProjectList).toHaveBeenLastCalledWith(
                '["music"]',
                "RECENT",
                0,
                gp.page + 1,
                expect.any(Function)
            );
            gp.cache.older.ProjectLastUpdated = 3;
            const freshResponse = mockPlanet.ServerInterface.downloadProjectList.mock.calls[1][4];
            freshResponse({
                success: true,
                data: [
                    ["older", 3],
                    ["newer", 2]
                ]
            });
            staleResponse({ success: true, data: [["older", 1]] });
            expect(gp.cards.map(card => card.id)).toEqual(["older", "newer"]);
        });

        it("should not initialize document-wide tooltips", () => {
            gp.cache.project1 = { ProjectName: "Project 1" };
            jest.spyOn(gp, "afterAddProjects").mockImplementation(() => {});

            gp.render([["project1", 1]]);

            expect(global.jQuery).not.toHaveBeenCalledWith(".tooltipped");
        });
    });

    describe("afterRefreshProjects", () => {
        it("should call addProjects on success", () => {
            const spy = jest.spyOn(gp, "addProjects").mockImplementation(() => {});
            gp.afterRefreshProjects({ success: true, data: [] });
            expect(spy).toHaveBeenCalledWith([], gp._requestId);
            spy.mockRestore();
        });

        it("should call throwOfflineError on failure", () => {
            const spy = jest.spyOn(gp, "throwOfflineError").mockImplementation(() => {});
            gp.afterRefreshProjects({ success: false });
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });

        it("should ignore an older tag response that arrives last", () => {
            const addProjects = jest.spyOn(gp, "addProjects").mockImplementation(() => {});
            gp.searchAllProjects();
            const firstResponse = mockPlanet.ServerInterface.downloadProjectList.mock.calls[0][4];
            gp.searchTags(["1"]);
            const secondResponse = mockPlanet.ServerInterface.downloadProjectList.mock.calls[1][4];

            secondResponse({ success: true, data: [["music", 2]] });
            firstResponse({ success: true, data: [["all", 1]] });

            expect(addProjects).toHaveBeenCalledTimes(1);
            expect(addProjects).toHaveBeenCalledWith([["music", 2]], gp._requestId);
        });

        it("should ignore a search response after the view refreshes", () => {
            const addProjects = jest.spyOn(gp, "addProjects").mockImplementation(() => {});
            gp.searchString = "drum";
            gp.search();
            const oldResponse = mockPlanet.ServerInterface.searchProjects.mock.calls[0][4];

            gp.refreshProjects();
            const currentResponse = mockPlanet.ServerInterface.searchProjects.mock.calls[1][4];
            oldResponse({ success: true, data: [["old", 1]] });
            currentResponse({ success: true, data: [["current", 2]] });

            expect(addProjects).toHaveBeenCalledTimes(1);
            expect(addProjects).toHaveBeenCalledWith([["current", 2]], gp._requestId);
        });

        it("should ignore an old Load More response after changing tags", () => {
            const addProjects = jest.spyOn(gp, "addProjects").mockImplementation(() => {});
            gp.searchAllProjects();
            gp.loadMoreProjects();
            const oldResponse = mockPlanet.ServerInterface.downloadProjectList.mock.calls[1][4];

            gp.searchTags(["1"]);
            const currentResponse = mockPlanet.ServerInterface.downloadProjectList.mock.calls[2][4];
            oldResponse({ success: true, data: [["old", 1]] });
            currentResponse({ success: true, data: [["current", 2]] });

            expect(addProjects).toHaveBeenCalledTimes(1);
            expect(addProjects).toHaveBeenCalledWith([["current", 2]], gp._requestId);
        });

        it("should ignore an old search Load More response after refreshing", () => {
            const addProjects = jest.spyOn(gp, "addProjects").mockImplementation(() => {});
            gp.oldSearchString = "drum";
            gp.loadMoreProjects();
            const oldResponse = mockPlanet.ServerInterface.searchProjects.mock.calls[0][4];

            gp.refreshProjects();
            const currentResponse = mockPlanet.ServerInterface.searchProjects.mock.calls[1][4];
            oldResponse({ success: true, data: [["old", 1]] });
            currentResponse({ success: true, data: [["current", 2]] });

            expect(addProjects).toHaveBeenCalledTimes(1);
            expect(addProjects).toHaveBeenCalledWith([["current", 2]], gp._requestId);
        });

        it("should ignore project details from an older tag response", () => {
            const render = jest.spyOn(gp, "render").mockImplementation(() => {});
            gp.searchAllProjects();
            mockPlanet.ServerInterface.downloadProjectList.mock.calls[0][4]({
                success: true,
                data: [["old", 1]]
            });
            const oldDetails = mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1];

            gp.searchTags(["1"]);
            mockPlanet.ServerInterface.downloadProjectList.mock.calls[1][4]({
                success: true,
                data: [["new", 2]]
            });
            const newDetails = mockPlanet.ServerInterface.getProjectDetails.mock.calls[1][1];
            oldDetails({ success: true, data: { ProjectName: "Old" } });
            newDetails({ success: true, data: { ProjectName: "New" } });

            expect(gp.cache.old).toBeUndefined();
            expect(gp.cache.new.ProjectName).toBe("New");
            expect(render).toHaveBeenCalledTimes(1);
            expect(render).toHaveBeenCalledWith([["new", 2]], false);
        });
    });

    describe("batch project offline error fix", () => {
        it("shows the connection error when final-page metadata fails in My Projects", () => {
            gp.searchMode = "USER_PROJECTS";
            mockPlanet.ServerInterface.getProjectDetails.mockImplementation((id, callback) => {
                callback({ success: false });
            });

            gp.addProjects([["unavailable", 1]]);

            expect(document.getElementById("global-projects").innerHTML).toContain(
                "Feature unavailable"
            );
        });

        it.each([false, true])(
            "starts a queued search once after a private page (more=%s)",
            more => {
                gp.searchMode = "USER_PROJECTS";
                gp.page = 1;
                gp.cache.private = { visible: 0, ProjectLastUpdated: 1 };
                gp.cache.next = { visible: 1, ProjectLastUpdated: 1 };
                const search = mockPlanet.ServerInterface.searchProjects;
                gp.searchString = "first";
                gp.search();
                gp.searchString = "second";
                gp.search();

                const data = [["private", 1]];
                if (more) data.push(["next", 1]);
                search.mock.calls[0][4]({ success: true, data });

                expect(search).toHaveBeenCalledTimes(2);
                expect(search).toHaveBeenLastCalledWith(
                    "second",
                    gp.sortBy,
                    0,
                    2,
                    expect.any(Function)
                );
            }
        );

        it("continues past private pages and shows a later published project", () => {
            gp.page = 1;
            gp.searchMode = "USER_PROJECTS";
            gp.cache.private = { visible: 0, ProjectLastUpdated: 1 };
            gp.cache.public = { visible: 1, ProjectLastUpdated: 1 };
            mockPlanet.ServerInterface.downloadProjectList.mockImplementation(
                (mode, sort, start, end, cb) => {
                    cb({
                        success: true,
                        data:
                            start === 0
                                ? [
                                      ["private", 1],
                                      ["public", 1]
                                  ]
                                : [["public", 1]]
                    });
                }
            );

            gp.refreshProjects();

            expect(mockPlanet.ServerInterface.downloadProjectList).toHaveBeenCalledTimes(2);
            expect(mockPlanet.ServerInterface.downloadProjectList.mock.calls[1][2]).toBe(1);
            expect(global.GlobalCard).toHaveBeenCalledTimes(1);
            expect(document.getElementById("global-projects").innerHTML).not.toContain(
                "No results"
            );
        });

        it("shows the empty state after every page contains only private projects", () => {
            gp.page = 1;
            gp.searchMode = "USER_PROJECTS";
            gp.cache.private = { visible: 0, ProjectLastUpdated: 1 };
            gp.cache.private2 = { visible: 0, ProjectLastUpdated: 1 };
            mockPlanet.ServerInterface.downloadProjectList.mockImplementation(
                (mode, sort, start, end, cb) => {
                    cb({
                        success: true,
                        data:
                            start === 0
                                ? [
                                      ["private", 1],
                                      ["private2", 1]
                                  ]
                                : [["private2", 1]]
                    });
                }
            );

            gp.refreshProjects();

            expect(mockPlanet.ServerInterface.downloadProjectList).toHaveBeenCalledTimes(2);
            expect(document.getElementById("global-projects").innerHTML).toContain(
                "No results found."
            );
        });

        it("should preserve offline error when all project details fail", () => {
            // Provide a non-empty batch of projects
            const mockData = [
                ["proj1", 123],
                ["proj2", 124]
            ];

            // Mock getProjectDetails to immediately fail (simulate offline)
            mockPlanet.ServerInterface.getProjectDetails.mockImplementation((id, cb) => {
                cb({ success: false });
            });

            const spyOffline = jest.spyOn(gp, "throwOfflineError");
            const spyNoProjects = jest.spyOn(gp, "throwNoProjectsError");

            gp.addProjects(mockData);

            // After addProjects, it should have downloaded details and failed for all
            expect(spyOffline).toHaveBeenCalled();
            expect(spyNoProjects).not.toHaveBeenCalled();

            // The final state of the UI should remain the offline message
            const el = document.getElementById("global-projects");
            expect(el.innerHTML).toContain("Feature unavailable");

            spyOffline.mockRestore();
            spyNoProjects.mockRestore();
        });

        it("should reset batch offline error when starting a new batch", () => {
            gp.batchHasOfflineError = true;
            jest.spyOn(gp, "addProjectToCache").mockImplementation(() => {});

            gp.downloadProjectsToCache([["proj1", 123]], jest.fn());

            expect(gp.batchHasOfflineError).toBe(false);

            gp.addProjectToCache.mockRestore();
        });

        it("does not let an old callback change pagination after starting a newer request", () => {
            const hideLoadMore = jest.spyOn(gp, "hideLoadMore");
            let callback;

            jest.spyOn(gp, "downloadProjectsToCache").mockImplementation((data, cb) => {
                callback = cb;
            });

            gp._requestId = 1;

            gp.addProjects([["proj1", 123]], 1);

            jest.spyOn(gp, "render").mockImplementation(() => {
                gp._requestId = 2;
            });

            hideLoadMore.mockClear();

            callback();

            expect(hideLoadMore).not.toHaveBeenCalled();
        });

        it("does not update cached-result pagination after a newer request starts", () => {
            gp.cache.proj1 = {
                ProjectLastUpdated: 123
            };

            gp._requestId = 1;

            const hideLoadMore = jest.spyOn(gp, "hideLoadMore");

            jest.spyOn(gp, "render").mockImplementation(() => {
                gp._requestId = 2;
            });

            gp.addProjects([["proj1", 123]], 1);

            expect(hideLoadMore).not.toHaveBeenCalled();
        });
    });
    describe("addProjectToCache", () => {
        it("should add project data to cache on success", () => {
            const callback = jest.fn();
            gp.loadCount = 1;
            gp.addProjectToCache(
                "proj1",
                { success: true, data: { ProjectName: "Test" } },
                callback
            );

            expect(gp.cache["proj1"].ProjectName).toBe("Test");
            expect(gp.cache["proj1"].ProjectData).toBeNull();
            expect(callback).toHaveBeenCalled();
        });

        it("should remove stale cache and not set offline error when a project is missing", () => {
            const callback = jest.fn();

            gp.loadCount = 1;
            gp.batchHasOfflineError = false;
            gp.cache["missing-project"] = {
                ProjectName: "Stale project"
            };

            gp.addProjectToCache(
                "missing-project",
                {
                    success: false,
                    error: "PROJECT_NOT_FOUND"
                },
                callback
            );

            expect(gp.cache["missing-project"]).toBeUndefined();
            expect(gp.batchHasOfflineError).toBe(false);
            expect(callback).toHaveBeenCalled();
        });

        it("should set batchHasOfflineError on failure", () => {
            const callback = jest.fn();
            gp.loadCount = 1;
            gp.batchHasOfflineError = false;
            gp.addProjectToCache(
                "proj1",
                {
                    success: false,
                    error: "ERROR_CONNECTION_FAILURE"
                },
                callback
            );

            expect(gp.batchHasOfflineError).toBe(true);
            expect(callback).toHaveBeenCalled();
        });

        it("should not invoke callback until loadCount reaches zero", () => {
            const callback = jest.fn();
            gp.loadCount = 3;
            gp.addProjectToCache("p1", { success: true, data: {} }, callback);
            expect(callback).not.toHaveBeenCalled();

            gp.addProjectToCache("p2", { success: true, data: {} }, callback);
            expect(callback).not.toHaveBeenCalled();

            gp.addProjectToCache("p3", { success: true, data: {} }, callback);
            expect(callback).toHaveBeenCalled();
        });
    });

    describe("showLoading / hideLoading", () => {
        it("should show the loading element", () => {
            gp.showLoading();
            expect(document.getElementById("global-load").style.display).toBe("block");
        });

        it("should hide the loading element", () => {
            gp.hideLoading();
            expect(document.getElementById("global-load").style.display).toBe("none");
        });
    });

    describe("showLoadMore / hideLoadMore", () => {
        it("should show the load-more button", () => {
            gp.showLoadMore();
            expect(document.getElementById("load-more-projects").style.display).toBe("block");
            expect(gp.loadButtonShown).toBe(true);
        });

        it("should hide the load-more button", () => {
            gp.hideLoadMore();
            expect(document.getElementById("load-more-projects").style.display).toBe("none");
            expect(gp.loadButtonShown).toBe(false);
        });
    });

    describe("showTags / hideTags", () => {
        it("should show the tags container", () => {
            gp.showTags();
            expect(document.getElementById("tagscontainer").style.display).toBe("block");
        });

        it("should hide the tags container", () => {
            gp.hideTags();
            expect(document.getElementById("tagscontainer").style.display).toBe("none");
        });
    });

    describe("throwOfflineError", () => {
        it("should hide loading and load-more, and show offline message", () => {
            gp.throwOfflineError();
            const el = document.getElementById("global-projects");
            expect(el.innerHTML).toContain("Feature unavailable");
            expect(document.getElementById("global-load").style.display).toBe("none");
            expect(document.getElementById("load-more-projects").style.display).toBe("none");
        });
    });

    describe("throwNoProjectsError", () => {
        it("should show no-projects message", () => {
            gp.throwNoProjectsError();
            const el = document.getElementById("global-projects");
            expect(el.innerHTML).toContain("No results found.");
        });
    });

    describe("status messages", () => {
        it("renders the offline message as a single container element", () => {
            const el = document.getElementById("global-projects");
            el.appendChild(document.createElement("span"));

            gp.throwOfflineError();

            expect(el.children).toHaveLength(1);
            const message = el.firstElementChild;
            expect(message.tagName).toBe("DIV");
            expect(message.classList.contains("container")).toBe(true);
            expect(message.classList.contains("center-align")).toBe(true);
            expect(message.textContent).toBe(
                "Feature unavailable - cannot connect to server. Reload Music Blocks to try again."
            );
        });

        it("renders the no-projects message as a single container element", () => {
            const el = document.getElementById("global-projects");
            el.appendChild(document.createElement("span"));

            gp.throwNoProjectsError();

            expect(el.children).toHaveLength(1);
            expect(el.firstElementChild.className).toBe("container center-align");
            expect(el.firstElementChild.textContent).toBe("No results found.");
        });

        it("names Turtle Blocks in the offline message when not in Music Blocks", () => {
            mockPlanet.IsMusicBlocks = false;
            gp = new GlobalPlanet(mockPlanet);

            gp.throwOfflineError();

            expect(document.getElementById("global-projects").textContent).toContain(
                "Reload Turtle Blocks"
            );
        });

        it("inserts translated text as text, not markup", () => {
            global._.mockImplementation(str =>
                str === "No results found." ? "<b>No results</b>" : str
            );
            gp = new GlobalPlanet(mockPlanet);

            gp.throwNoProjectsError();

            const message = document.getElementById("global-projects").firstElementChild;
            expect(message.querySelector("b")).toBeNull();
            expect(message.textContent).toBe("<b>No results</b>");
            global._.mockImplementation(str => str);
        });

        it("is removed by cleanContainer before cards render", () => {
            gp.throwNoProjectsError();

            gp.cleanContainer();

            expect(document.getElementById("global-projects").children).toHaveLength(0);
        });

        it("shows the offline message without destroying globalcontents when init runs offline", () => {
            mockPlanet.ConnectedToServer = false;
            const contents = document.getElementById("globalcontents");
            contents.appendChild(document.createElement("span"));

            gp.init();

            expect(document.getElementById("globaltitle").textContent).toBe(
                "Cannot connect to server"
            );

            expect(contents.children).toHaveLength(1);
            expect(contents.firstElementChild.tagName).toBe("SPAN");
            expect(contents.style.display).toBe("none");

            const offline = document.getElementById("global-startup-offline");
            expect(offline.firstElementChild.className).toBe("container center-align");
            expect(offline.textContent).toContain("Feature unavailable");
        });
    });

    describe("afterAddProjects", () => {
        it("should increment index by page size", () => {
            gp.index = 0;
            gp.oldSearchString = "";
            gp.afterAddProjects();
            expect(gp.index).toBe(24);
        });

        it("should call afterSearch when search string exists", () => {
            const spy = jest.spyOn(gp, "afterSearch").mockImplementation(() => {});
            gp.oldSearchString = "query";
            gp.afterAddProjects();
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });
    });

    describe("afterSearch", () => {
        it("should set searching to false", () => {
            gp.searching = true;
            gp.searchString = "";
            gp.oldSearchString = "";
            gp.afterSearch();
            expect(gp.searching).toBe(false);
        });

        it("should call search again if searchString changed", () => {
            const spy = jest.spyOn(gp, "search").mockImplementation(() => {});
            gp.searchString = "new query";
            gp.oldSearchString = "old query";
            gp.afterSearch();
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });
    });

    describe("search after an error", () => {
        it("runs the next search after a failed one", () => {
            gp.searchString = "drums";
            gp.search();
            mockPlanet.ServerInterface.searchProjects.mock.calls[0][4]({
                success: false,
                error: "ERROR_CONNECTION_FAILURE"
            });

            gp.searchString = "piano";
            gp.search();

            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(2);
            expect(mockPlanet.ServerInterface.searchProjects.mock.calls[1][0]).toBe("piano");
        });

        it("resumes a pending query when the active search fails", () => {
            gp.searchString = "drums";
            gp.search();

            gp.searchString = "piano";
            gp.search();

            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(1);

            mockPlanet.ServerInterface.searchProjects.mock.calls[0][4]({
                success: false,
                error: "ERROR_CONNECTION_FAILURE"
            });

            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(2);
            expect(mockPlanet.ServerInterface.searchProjects.mock.calls[1][0]).toBe("piano");
        });

        it("clears a failed search back to the tag view", () => {
            gp.searchMode = "ALL_PROJECTS";
            gp.searchString = "drums";
            gp.search();
            mockPlanet.ServerInterface.searchProjects.mock.calls[0][4]({ success: false });

            gp.searchString = "";
            gp.search();

            expect(mockPlanet.ServerInterface.downloadProjectList).toHaveBeenCalledTimes(1);
            expect(document.getElementById("tagscontainer").style.display).not.toBe("none");
        });

        it("runs the next search when no result of a search could be loaded", () => {
            mockPlanet.ServerInterface.getProjectDetails.mockImplementation((id, cb) =>
                cb({ success: false })
            );
            gp.searchString = "drums";
            gp.search();
            mockPlanet.ServerInterface.searchProjects.mock.calls[0][4]({
                success: true,
                data: [["proj1", 123]]
            });

            gp.searchString = "piano";
            gp.search();

            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(2);
        });
    });

    describe("afterDownloadData", () => {
        it("should store data in cache and call callback on success", () => {
            gp.cache["proj1"] = { ProjectData: null };
            const callback = jest.fn();
            gp.afterDownloadData("proj1", { success: true, data: "projectData" }, callback, null);

            expect(gp.cache["proj1"].ProjectData).toBe("projectData");
            expect(callback).toHaveBeenCalledWith("projectData");
        });

        it("should call callback with decoded data when id is not in cache", () => {
            const callback = jest.fn();
            gp.afterDownloadData("unknown", { success: true, data: "rawData" }, callback, null);
            expect(callback).toHaveBeenCalledWith("rawData");
        });

        it("should call error callback on failure", () => {
            const callback = jest.fn();
            const errorFn = jest.fn();
            gp.afterDownloadData("proj1", { success: false }, callback, errorFn);
            expect(errorFn).toHaveBeenCalled();
            expect(callback).not.toHaveBeenCalled();
        });

        it("should show error toast when error callback is null and SaveInterface is available", () => {
            mockPlanet.SaveInterface = { showToast: jest.fn() };
            const callback = jest.fn();
            gp.afterDownloadData("proj1", { success: false }, callback, null);
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Could not load project. Please check your connection and try again.",
                true
            );
            expect(callback).not.toHaveBeenCalled();
        });

        it("should not throw when error callback is null and SaveInterface is missing", () => {
            const callback = jest.fn();
            expect(() => {
                gp.afterDownloadData("proj1", { success: false }, callback, null);
            }).not.toThrow();
        });

        it("should not overwrite cache if row was replaced by refresh while download was in flight", () => {
            const staleEntry = { ProjectData: null, ProjectLastUpdated: "v1" };
            const freshEntry = { ProjectData: null, ProjectLastUpdated: "v2" };
            gp.cache["proj1"] = freshEntry;
            const callback = jest.fn();
            gp.afterDownloadData(
                "proj1",
                { success: true, data: "oldData" },
                callback,
                null,
                staleEntry
            );

            expect(gp.cache["proj1"].ProjectData).toBeNull();
            expect(callback).toHaveBeenCalledWith("oldData");
        });
    });

    describe("initTagList", () => {
        it("loads the default tag's projects once", () => {
            const loadAll = jest.fn();
            mockPlanet.TagsManifest = {};
            GlobalTag.mockImplementationOnce(() => {
                const tag = { select: jest.fn(), unselect: jest.fn(), selected: false };
                tag.init = obj => {
                    tag.specialTag = true;
                    tag.func = obj.func;
                };
                return tag;
            });
            gp.specialTags = [{ name: "All Projects", func: loadAll, defaultTag: true }];

            gp.initTagList();

            expect(loadAll).toHaveBeenCalledTimes(1);
        });
    });

    describe("selectSpecialTag / unselectSpecialTags", () => {
        it("should unselect all tags then select the given one", () => {
            const mockTag1 = {
                unselect: jest.fn(),
                select: jest.fn(),
                func: jest.fn(),
                specialTag: true
            };
            const mockTag2 = {
                unselect: jest.fn(),
                select: jest.fn(),
                func: jest.fn(),
                specialTag: false
            };
            gp.tags = [mockTag1, mockTag2];

            gp.selectSpecialTag(mockTag1);

            expect(mockTag1.unselect).toHaveBeenCalled();
            expect(mockTag2.unselect).toHaveBeenCalled();
            expect(mockTag1.select).toHaveBeenCalled();
            expect(mockTag1.func).toHaveBeenCalled();
        });

        it("unselectSpecialTags should only unselect special tags", () => {
            const special = { unselect: jest.fn(), specialTag: true };
            const regular = { unselect: jest.fn(), specialTag: false };
            gp.tags = [special, regular];

            gp.unselectSpecialTags();

            expect(special.unselect).toHaveBeenCalled();
            expect(regular.unselect).not.toHaveBeenCalled();
        });
    });

    describe("global search interactions", () => {
        beforeEach(() => {
            jest.useFakeTimers();
            jest.spyOn(gp, "initTagList").mockImplementation(() => {});
            jest.spyOn(gp, "search").mockImplementation(() => {});
            gp.init();
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it("should debounce global search input", () => {
            const input = document.getElementById("global-search");

            input.value = " piano ";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            expect(gp.searchString).toBe("");
            expect(gp.search).not.toHaveBeenCalled();

            jest.advanceTimersByTime(300);

            expect(gp.searchString).toBe("piano");
            expect(gp.searchDebounce).toBeNull();
            expect(gp.search).toHaveBeenCalledTimes(1);
        });

        it("should not let an in-flight search bypass the debounce", () => {
            const input = document.getElementById("global-search");

            gp.searchString = "old-query";
            gp.oldSearchString = "old-query";
            gp.searching = true;

            input.value = "new-query";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            expect(gp.searchString).toBe("old-query");
            expect(gp.search).not.toHaveBeenCalled();

            gp.afterSearch();

            expect(gp.searching).toBe(false);
            expect(gp.search).not.toHaveBeenCalled();

            jest.advanceTimersByTime(299);

            expect(gp.searchString).toBe("old-query");
            expect(gp.search).not.toHaveBeenCalled();

            jest.advanceTimersByTime(1);

            expect(gp.searchString).toBe("new-query");
            expect(gp.searchDebounce).toBeNull();
            expect(gp.search).toHaveBeenCalledTimes(1);
        });

        it("should not search while IME composition is in progress", () => {
            const input = document.getElementById("global-search");

            input.value = "ピ";

            const composingInput = new Event("input", { bubbles: true });
            Object.defineProperty(composingInput, "isComposing", {
                value: true
            });

            input.dispatchEvent(composingInput);

            expect(gp.searchString).toBe("");
            expect(gp.search).not.toHaveBeenCalled();

            jest.advanceTimersByTime(300);

            expect(gp.search).not.toHaveBeenCalled();
        });

        it("should search once after IME composition ends", () => {
            const input = document.getElementById("global-search");

            input.value = "ピアノ";
            input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));

            expect(gp.searchString).toBe("");
            expect(gp.search).not.toHaveBeenCalled();

            jest.advanceTimersByTime(300);

            expect(gp.searchString).toBe("ピアノ");
            expect(gp.search).toHaveBeenCalledTimes(1);
        });

        it("should ignore Enter while IME composition is in progress", () => {
            const input = document.getElementById("global-search");

            input.value = "ピアノ";

            const enter = new KeyboardEvent("keydown", {
                key: "Enter",
                bubbles: true
            });

            Object.defineProperty(enter, "isComposing", {
                value: true
            });

            input.dispatchEvent(enter);

            expect(gp.search).not.toHaveBeenCalled();
        });

        it("should cancel pending debounce when Enter is pressed", () => {
            const input = document.getElementById("global-search");

            input.value = " piano ";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            input.dispatchEvent(
                new KeyboardEvent("keydown", {
                    key: "Enter",
                    bubbles: true
                })
            );

            expect(gp.searchString).toBe("piano");
            expect(gp.search).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(300);

            expect(gp.search).toHaveBeenCalledTimes(1);
        });

        it("should cancel pending debounce when primary search is cleared", () => {
            const input = document.getElementById("global-search");
            const close = document.getElementById("search-close");

            input.value = "piano";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            close.dispatchEvent(new Event("click", { bubbles: true }));

            expect(input.value).toBe("");
            expect(gp.searchString).toBe("");
            expect(close.style.display).toBe("none");
            expect(gp.search).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(300);

            expect(gp.search).toHaveBeenCalledTimes(1);
        });

        it("should return focus to global search after clearing", () => {
            const input = document.getElementById("global-search");
            const close = document.getElementById("search-close");

            input.value = "hello";
            close.style.display = "block";
            close.focus();

            expect(document.activeElement).toBe(close);

            close.click();

            expect(input.value).toBe("");
            expect(document.activeElement).toBe(input);
            expect(close.style.display).toBe("none");
            expect(gp.search).toHaveBeenCalledTimes(1);
        });

        it("should restore the browse view when live search is manually cleared", () => {
            const input = document.getElementById("global-search");

            gp.search.mockRestore();
            const refreshSpy = jest.spyOn(gp, "refreshProjects").mockImplementation(() => {});

            gp.searchString = "wrong-query";
            gp.oldSearchString = "wrong-query";
            gp.searching = false;

            document.getElementById("tagscontainer").style.display = "none";

            input.value = "";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            jest.advanceTimersByTime(300);

            expect(gp.searchString).toBe("");
            expect(gp.oldSearchString).toBe("");
            expect(document.getElementById("tagscontainer").style.display).not.toBe("none");
            expect(refreshSpy).toHaveBeenCalledTimes(1);
        });

        it("should cancel a pending debounce when IME composition starts", () => {
            const input = document.getElementById("global-search");

            input.value = "p";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            expect(gp.search).not.toHaveBeenCalled();

            input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));

            expect(gp.searchDebounce).toBeNull();

            jest.advanceTimersByTime(300);

            expect(gp.search).not.toHaveBeenCalled();
        });

        it("should discard a queued query when composition starts during an active search", () => {
            const input = document.getElementById("global-search");

            gp.search.mockRestore();

            // Search A is still running.
            gp.searchString = "drums";
            gp.search();

            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(1);

            // Search B finishes debouncing but must wait for A.
            input.value = "piano";
            input.dispatchEvent(new Event("input", { bubbles: true }));

            jest.advanceTimersByTime(300);

            expect(gp.searchString).toBe("piano");
            expect(gp.searching).toBe(true);
            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(1);

            // Composition begins: discard queued search B.
            input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));

            expect(gp.searchString).toBe("drums");
            expect(gp.searchDebounce).toBeNull();

            // Search A finishes during composition.
            mockPlanet.ServerInterface.searchProjects.mock.calls[0][4]({
                success: true,
                data: []
            });

            // Search B must not start.
            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(1);

            // The final composed query should be the next search.
            input.value = "ピアノ";
            input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));

            jest.advanceTimersByTime(300);

            expect(mockPlanet.ServerInterface.searchProjects).toHaveBeenCalledTimes(2);
            expect(mockPlanet.ServerInterface.searchProjects.mock.calls[1][0]).toBe("ピアノ");
        });
    });

    describe("destroy", () => {
        it("should call ProjectViewer.destroy() when ProjectViewer exists", () => {
            const mockDestroy = jest.fn();
            gp.ProjectViewer = { destroy: mockDestroy };

            gp.destroy();

            expect(mockDestroy).toHaveBeenCalled();
        });

        it("should cancel a pending search debounce timer", () => {
            jest.useFakeTimers();

            const delayedSearch = jest.fn();

            gp.searchDebounce = setTimeout(delayedSearch, 300);

            gp.destroy();

            jest.advanceTimersByTime(300);

            expect(delayedSearch).not.toHaveBeenCalled();
            expect(gp.searchDebounce).toBeNull();

            jest.useRealTimers();
        });

        it("should not throw when ProjectViewer is null", () => {
            gp.ProjectViewer = null;
            expect(() => gp.destroy()).not.toThrow();
        });

        it("should remove own tracked listeners and reset listenerRefs", () => {
            const el = document.getElementById("load-more-projects");
            const bound = jest.fn();
            gp.listenerRefs = [{ el, type: "click", bound }];
            const removeSpy = jest.spyOn(el, "removeEventListener");

            gp.destroy();

            expect(removeSpy).toHaveBeenCalledWith("click", bound);
            expect(gp.listenerRefs).toEqual([]);
        });
    });

    describe("init destroy init regression", () => {
        it("should not accumulate listeners across re-init cycles", () => {
            jest.spyOn(gp, "initTagList").mockImplementation(() => {});

            gp.init();
            const countAfterFirstInit = gp.listenerRefs.length;
            expect(countAfterFirstInit).toBeGreaterThan(0);

            gp.destroy();
            expect(gp.listenerRefs).toEqual([]);

            gp.init();
            // second init should register the same number of listeners not double them
            expect(gp.listenerRefs.length).toBe(countAfterFirstInit);
        });
    });

    describe("cache freshness and versioning", () => {
        it("forceAddToCache should call getProjectDetails with skipCache = true", () => {
            const cb = jest.fn();
            gp.forceAddToCache("repo-1", cb);

            expect(mockPlanet.ServerInterface.getProjectDetails).toHaveBeenCalledWith(
                "repo-1",
                expect.any(Function),
                true
            );
        });

        it("forceAddToCache should open only after details are cached", () => {
            const cb = jest.fn(() => {
                expect(gp.cache["repo-1"].ProjectName).toBe("Test");
            });
            gp.forceAddToCache("repo-1", cb);
            const response = mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1];

            response({ success: true, data: { ProjectName: "Test" } });

            expect(gp.cache["repo-1"].ProjectName).toBe("Test");
            expect(cb).toHaveBeenCalledTimes(1);
            expect(gp.loadCount).toBe(0);
        });

        it("ignores a late badge response after the list changes", () => {
            const cb = jest.fn();
            gp.cache["repo-1"] = { ProjectName: "Existing" };
            gp.forceAddToCache("repo-1", cb);
            const response = mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1];

            gp.refreshProjects();
            response({ success: true, data: { ProjectName: "Stale" } });

            expect(gp.cache["repo-1"].ProjectName).toBe("Existing");
            expect(cb).not.toHaveBeenCalled();

            response({ success: false });
            expect(document.getElementById("global-badge-error")).toBeNull();
        });

        it("forceAddToCache should show an error without opening when details fail", () => {
            const cb = jest.fn();
            gp.forceAddToCache("repo-1", cb);
            const response = mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1];

            response({ success: false });

            expect(cb).not.toHaveBeenCalled();
            expect(document.getElementById("global-badge-error").textContent).toBe(
                "Could not load the published project. Try again."
            );
            expect(gp.loadCount).toBe(0);
        });

        it("forceAddToCache should remove stale metadata when the project is gone", () => {
            const cb = jest.fn();
            gp.cache["repo-1"] = { ProjectName: "Stale" };
            gp.forceAddToCache("repo-1", cb);
            const response = mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1];

            response({ success: false, error: "PROJECT_NOT_FOUND" });

            expect(gp.cache["repo-1"]).toBeUndefined();
            expect(cb).not.toHaveBeenCalled();
            expect(document.getElementById("global-badge-error").textContent).toBe(
                "This project is no longer available."
            );
        });

        it("forceAddToCache should keep a pending list when the badge request fails", () => {
            const cb = jest.fn();
            const list = document.getElementById("global-projects");
            list.innerHTML = "<div>existing card</div>";
            gp.loadCount = 2;
            gp.searching = true;

            gp.forceAddToCache("repo-1", cb);
            const response = mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1];
            response({ success: false });

            expect(cb).not.toHaveBeenCalled();
            expect(list.innerHTML).toContain("existing card");
            expect(gp.loadCount).toBe(2);
            expect(gp.searching).toBe(true);
            expect(document.getElementById("global-badge-error")).not.toBeNull();

            gp.render([]);

            expect(document.getElementById("global-badge-error")).not.toBeNull();
        });

        it("forceAddToCache should not disturb a list that is still loading", () => {
            const cb = jest.fn();
            gp.loadCount = 2;
            gp.forceAddToCache("repo-1", cb);
            const response = mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1];

            response({ success: true, data: { ProjectName: "Test" } });

            expect(cb).toHaveBeenCalledTimes(1);
            expect(gp.loadCount).toBe(2);
        });

        it("clears the badge error when the project list refreshes", () => {
            gp.showBadgeError("Could not load the published project. Try again.");
            expect(document.getElementById("global-badge-error")).not.toBeNull();

            gp.refreshProjects();

            expect(document.getElementById("global-badge-error")).toBeNull();
        });

        it("clears the badge error when a search starts", () => {
            gp.showBadgeError("Could not load the published project. Try again.");
            gp.searchString = "music";

            gp.search();

            expect(document.getElementById("global-badge-error")).toBeNull();
        });

        it("downloadDataToCache should pass expectedUpdatedAt from cache to downloadProject", () => {
            gp.cache["repo-1"] = {
                ProjectLastUpdated: "2026-10-01T12:00:00Z"
            };
            const cb = jest.fn();

            gp.downloadDataToCache("repo-1", cb);

            expect(mockPlanet.ServerInterface.downloadProject).toHaveBeenCalledWith(
                "repo-1",
                expect.any(Function),
                "2026-10-01T12:00:00Z"
            );
        });

        it("downloadProjectsToCache should fetch details for projects", () => {
            const cb = jest.fn();

            gp.downloadProjectsToCache([["repo-1", "2026-10-01T12:00:00Z"]], cb);

            expect(mockPlanet.ServerInterface.getProjectDetails).toHaveBeenCalledWith(
                "repo-1",
                expect.any(Function)
            );
        });
    });

    describe("remix credit", () => {
        const flush = () => new Promise(resolve => setTimeout(resolve, 0));

        beforeEach(() => {
            mockPlanet.ProjectStorage.initialiseNewProject = jest.fn(() =>
                Promise.resolve("new-id")
            );
            mockPlanet.ProjectStorage.addGitRepoData = jest.fn(() => Promise.resolve());
            mockPlanet.ProjectStorage.setRemixedFrom = jest.fn(() => Promise.resolve());
            mockPlanet._postGitState = jest.fn();
            gp.cache["guitar-song"] = { ProjectName: "Guitar Song", ProjectImage: null };
        });

        it("remembers the original project when a project is forked", async () => {
            mockPlanet.ServerInterface.forkProject = jest.fn((id, callback) =>
                callback({ success: true, repository: "remix-of-guitar-song", projectData: "data" })
            );

            gp.forkGlobalProject("guitar-song", null);
            await flush();

            expect(mockPlanet.ProjectStorage.setRemixedFrom).toHaveBeenCalledWith(
                "new-id",
                "guitar-song",
                "Guitar Song"
            );
            expect(mockPlanet._postGitState).toHaveBeenCalledWith("new-id");
        });

        it("remembers the original project when the fork data is fetched separately", async () => {
            mockPlanet.ServerInterface.forkProject = jest.fn((id, callback) =>
                callback({ success: true, repository: "remix-of-guitar-song", projectData: null })
            );
            jest.spyOn(gp, "getData").mockImplementation((id, callback) => callback("data"));

            gp.forkGlobalProject("guitar-song", null);
            await flush();

            expect(mockPlanet.ProjectStorage.setRemixedFrom).toHaveBeenCalledWith(
                "new-id",
                "guitar-song",
                "Guitar Song"
            );
        });

        it("remembers the original project when a Planet project is opened as a remix", async () => {
            jest.spyOn(gp, "getData").mockImplementation((id, callback) => callback("data"));

            gp.openGlobalProject("guitar-song");
            await flush();

            expect(mockPlanet.ProjectStorage.setRemixedFrom).toHaveBeenCalledWith(
                "new-id",
                "guitar-song",
                "Guitar Song"
            );
            expect(mockPlanet._postGitState).toHaveBeenCalledWith("new-id");
        });

        it("saves an empty name, not the repo id, when a forked project isn't cached", async () => {
            mockPlanet.ServerInterface.forkProject = jest.fn((id, callback) =>
                callback({ success: true, repository: "remix-of-drum-beat", projectData: "data" })
            );

            gp.forkGlobalProject("drum-beat", null);
            await flush();

            expect(mockPlanet.ProjectStorage.setRemixedFrom).toHaveBeenCalledWith(
                "new-id",
                "drum-beat",
                ""
            );
        });

        it.each([
            [
                "forking",
                () => {
                    mockPlanet.ServerInterface.forkProject = jest.fn((id, callback) =>
                        callback({
                            success: true,
                            repository: "remix-of-guitar-song",
                            projectData: "data"
                        })
                    );
                    gp.forkGlobalProject("guitar-song", null);
                }
            ],
            [
                "opening",
                () => {
                    jest.spyOn(gp, "getData").mockImplementation((id, callback) =>
                        callback("data")
                    );
                    gp.openGlobalProject("guitar-song");
                }
            ]
        ])(
            "still sends the git state when saving the credit fails while %s",
            async (_label, run) => {
                const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
                mockPlanet.ProjectStorage.setRemixedFrom = jest.fn(() =>
                    Promise.reject(new Error("quota exceeded"))
                );

                run();
                await flush();

                expect(mockPlanet._postGitState).toHaveBeenCalledWith("new-id");
                expect(errorSpy).toHaveBeenCalledWith(
                    "[GlobalPlanet] Could not save the remix credit:",
                    expect.any(Error)
                );
                errorSpy.mockRestore();
            }
        );

        it("still remembers the repo when the original name isn't cached", async () => {
            jest.spyOn(gp, "getData").mockImplementation((id, callback) => callback("data"));

            gp.openGlobalProject("drum-beat");
            await flush();

            expect(mockPlanet.ProjectStorage.setRemixedFrom).toHaveBeenCalledWith(
                "new-id",
                "drum-beat",
                ""
            );
        });
    });
});
