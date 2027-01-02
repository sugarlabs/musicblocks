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
global.jQuery = jest.fn(() => ({
    modal: jest.fn(),
    material_chip: jest.fn().mockReturnValue([]),
    on: jest.fn()
}));
global.Materialize = {
    updateTextFields: jest.fn()
};

const { Publisher } = require("../Publisher");

describe("Publisher", () => {
    let publisher;
    let mockPlanet;

    beforeEach(() => {
        jest.clearAllMocks();
        document.body.innerHTML = `
            <div id="publisher">
                <div id="publisher-content"></div>
                <form id="publisher-form">
                    <input type="text" id="publish-id" />
                    <input type="text" id="publish-title" />
                    <label id="publish-title-label"></label>
                    <textarea id="publish-description"></textarea>
                    <label id="publish-description-label"></label>
                    <img id="publish-image" />
                    <div id="publisher-ptitle"></div>
                    <div id="publisher-error" style="display:none;"></div>
                    <div id="publisher-progress" style="visibility:hidden;"></div>
                    <button id="publisher-submit"></button>
                    <button id="publisher-cancel"></button>
                </form>
            </div>
        `;

        mockPlanet = {
            IsMusicBlocks: true,
            ConnectedToServer: true,
            TagsManifest: {
                1: { TagName: "Music", IsTagUserAddable: "1" },
                2: { TagName: "Art", IsTagUserAddable: "1" },
                3: { TagName: "System", IsTagUserAddable: "0" }
            },
            LocalPlanet: {
                ProjectTable: {
                    "proj-1": {
                        ProjectName: "My Song",
                        ProjectImage: "song.png",
                        ProjectData:
                            '[[0,"start",100,100,[null,1,null]],[1,"newnote",0,0,[0,2,3,null]]]',
                        PublishedData: null
                    },
                    "proj-2": {
                        ProjectName: "Published Song",
                        ProjectImage: "song2.png",
                        ProjectData: '[[0,"pitch",100,100,[null,null]]]',
                        PublishedData: {
                            ProjectDescription: "A cool song",
                            ProjectTags: ["1"]
                        }
                    }
                },
                updateProjects: jest.fn(),
                Publisher: { open: jest.fn() }
            },
            ProjectStorage: {
                encodeTB: jest.fn(data => "encoded:" + data),
                getDefaultCreatorName: jest.fn().mockReturnValue("Test User"),
                addPublishedData: jest.fn(),
                renameProject: jest.fn()
            },
            ServerInterface: {
                addProject: jest.fn()
            },
            GlobalPlanet: {
                refreshProjects: jest.fn()
            },
            analyzeProject: jest
                .fn()
                .mockReturnValue([
                    false,
                    true,
                    true,
                    true,
                    true,
                    true,
                    false,
                    false,
                    true,
                    false,
                    false
                ])
        };

        publisher = new Publisher(mockPlanet);
    });

    afterEach(() => {
        document.body.innerHTML = "";

        global.jQuery.mockImplementation(() => ({
            modal: jest.fn(),
            material_chip: jest.fn().mockReturnValue([]),
            on: jest.fn()
        }));
    });

    describe("constructor", () => {
        it("should initialize with correct default values", () => {
            expect(publisher.Planet).toBe(mockPlanet);
            expect(publisher.ChipTags).toBeNull();
            expect(publisher.PlaceholderMBImage).toBe("images/mbgraphic.png");
            expect(publisher.PlaceholderTBImage).toBe("images/tbgraphic.png");
            expect(publisher.TitleLowerBound).toBe(1);
            expect(publisher.TitleUpperBound).toBe(50);
            expect(publisher.DescriptionLowerBound).toBe(1);
            expect(publisher.DescriptionUpperBound).toBe(1000);
            expect(publisher.IsShareLink).toBe(false);
        });

        it("should set ProjectTable from LocalPlanet", () => {
            expect(publisher.ProjectTable).toBe(mockPlanet.LocalPlanet.ProjectTable);
        });
    });

    describe("dataToTags", () => {
        // The shape the git backend's /tagManifest returns: keyed by name, not number.
        const LIVE_MANIFEST = {
            music: { TagName: "Music", IsTagUserAddable: "1" },
            math: { TagName: "Math", IsTagUserAddable: "1" },
            art: { TagName: "Art", IsTagUserAddable: "1" },
            interactive: { TagName: "Interactive", IsTagUserAddable: "1" }
        };

        it("suggests every tag its score earns, by manifest id (JSON string input)", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            // mock score: pitch+tone, mouse+pen, number and sensors are all set
            const tags = publisher.dataToTags('[[0,"start",100,100,[null,1]]]');
            expect(tags).toEqual(["music", "art", "interactive", "math"]);
        });

        it("suggests every tag its score earns with already-parsed array input", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            const projectBlocks = [
                [0, "start", 100, 100, [null, 1]],
                [1, ["number", 4], 0, 0, [0]]
            ];
            const tags = publisher.dataToTags(projectBlocks);
            expect(tags).toEqual(["music", "art", "interactive", "math"]);
            expect(mockPlanet.analyzeProject).toHaveBeenCalledWith({
                blockList: [
                    { name: "start", connections: [null, 1] },
                    { name: "number", connections: [0] }
                ]
            });
        });

        it("produces identical tag suggestions for JSON string and parsed array representations", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            mockPlanet.analyzeProject.mockReturnValue([0, 1, 1, 0, 0, 4, 0, 0, 0, 0, 0]);
            const projectBlocks = [
                [0, "start", 100, 100, [null, 1]],
                [1, ["number", 4], 0, 0, [0]]
            ];
            const jsonTags = publisher.dataToTags(JSON.stringify(projectBlocks));
            const arrayTags = publisher.dataToTags(projectBlocks);
            expect(arrayTags).toEqual(jsonTags);
            expect(arrayTags).toEqual(["music", "math"]);
        });

        it("suggests only the tags the score earns", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            mockPlanet.analyzeProject.mockReturnValue([0, 1, 1, 0, 0, 4, 0, 0, 0, 0, 0]);
            expect(publisher.dataToTags("[]")).toEqual(["music", "math"]);
        });

        it("leaves out a tag the manifest doesn't have", () => {
            // the default fixture has Music and Art only
            const tags = publisher.dataToTags('[[0,"start",100,100,[null,1]]]');
            expect(tags).toEqual(["1", "2"]);
        });

        it("scores the project's own blocks rather than the open workspace", () => {
            publisher.dataToTags(
                '[[0,"start",100,100,[null,1,null]],[1,["number",{"value":4}],0,0,[0]]]'
            );
            expect(mockPlanet.analyzeProject).toHaveBeenCalledWith({
                blockList: [
                    { name: "start", connections: [null, 1, null] },
                    { name: "number", connections: [0] }
                ]
            });
        });

        it("pre-selects the suggested tags when the publish dialog opens", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            mockPlanet.analyzeProject.mockReturnValue([0, 1, 1, 0, 0, 4, 0, 0, 0, 0, 0]);
            const setTagInput = jest.spyOn(publisher, "setTagInput").mockImplementation(() => {});

            publisher.open("proj-1");

            expect(setTagInput).toHaveBeenCalledWith([
                { tag: "Music", id: "music" },
                { tag: "Math", id: "math" }
            ]);
        });

        it("fails safely and returns empty tag list for invalid JSON and unsupported data types", () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            expect(publisher.dataToTags("not valid json")).toEqual([]);
            expect(publisher.dataToTags(null)).toEqual([]);
            expect(publisher.dataToTags(undefined)).toEqual([]);
            expect(publisher.dataToTags(123)).toEqual([]);
            expect(publisher.dataToTags(true)).toEqual([]);
            expect(publisher.dataToTags({})).toEqual([]);
            expect(publisher.dataToTags({ blocks: [] })).toEqual([]);
            expect(publisher.dataToTags('{"not": "an array"}')).toEqual([]);
            expect(consoleSpy).toHaveBeenCalled();
            consoleSpy.mockRestore();
        });

        it("safely skips malformed block entries and missing or malformed connections", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            mockPlanet.analyzeProject.mockReturnValue([0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
            const malformedData = [
                null,
                "not an array",
                123,
                [],
                [0, null, 0, 0, []],
                [1, 999, 0, 0, []],
                [2, [null], 0, 0, []],
                [3, []],
                [4, "start"],
                [5, "start", 100, 100, null],
                [6, "start", 100, 100, "not-an-array"],
                [7, "start", 100, 100, 123],
                [8, "start", 100, 100, {}],
                [9, "pitch", 100, 100, [null, 4]],
                [10, ["tone", 1], 0, 0, [3]]
            ];

            const tags = publisher.dataToTags(malformedData);
            expect(tags).toEqual(["music"]);
            expect(mockPlanet.analyzeProject).toHaveBeenCalledWith({
                blockList: [
                    { name: "pitch", connections: [null, 4] },
                    { name: "tone", connections: [3] }
                ]
            });
        });

        it("does not mutate the input project data array or its block objects", () => {
            const projectBlocks = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, ["number", 4], 0, 0, [0]],
                [2, "newnote", 0, 0, [1, null]]
            ];
            const clone = JSON.parse(JSON.stringify(projectBlocks));
            publisher.dataToTags(projectBlocks);
            expect(projectBlocks).toEqual(clone);
        });

        it("should handle empty array data", () => {
            const tags = publisher.dataToTags("[]");
            // analyzeProject still returns mock scores
            expect(Array.isArray(tags)).toBe(true);
        });
    });

    describe("findTagWithName", () => {
        it("should find a tag by name", () => {
            expect(publisher.findTagWithName("Music")).toBe("1");
            expect(publisher.findTagWithName("Art")).toBe("2");
        });

        it("should return null for non-existent tag name", () => {
            expect(publisher.findTagWithName("NonExistent")).toBeNull();
        });

        it("should return null when the tag manifest has not loaded", () => {
            mockPlanet.TagsManifest = null;
            expect(publisher.findTagWithName("Music")).toBeNull();
        });
    });

    describe("addTags", () => {
        const setupChipMocks = initialChips => {
            const handlers = {};
            let chips = initialChips;
            const material_chip = jest.fn(arg => {
                if (arg === "data") return chips;
                if (arg && Array.isArray(arg.data)) chips = arg.data;
            });
            const on = jest.fn((event, handler) => {
                handlers[event] = handler;
            });
            global.jQuery.mockReturnValue({ on, material_chip });
            return {
                handlers,
                material_chip,
                setChips: next => {
                    chips = next;
                },
                getChips: () => chips
            };
        };

        it("should build ChipTags from user-addable tags", () => {
            publisher.addTags();
            expect(publisher.ChipTags).toEqual({ Music: null, Art: null });
        });

        it("should not throw when the tag manifest has not loaded", () => {
            mockPlanet.TagsManifest = null;
            expect(() => publisher.addTags()).not.toThrow();
            expect(publisher.ChipTags).toEqual({});
        });

        it("should preserve remaining tags when deleting a tag not in ChipTags", () => {
            const mock = setupChipMocks([
                { tag: "Music", id: "1" },
                { tag: "System", id: "3" }
            ]);
            publisher.addTags();

            // Materialize removes the deleted chip before triggering chip.delete.
            mock.setChips([{ tag: "Music", id: "1" }]);
            mock.handlers["chip.delete"]({}, { tag: "System", id: "3" });

            expect(mock.getChips()).toEqual([{ tag: "Music", id: "1" }]);
        });

        it("should preserve remaining tags when deleting a chip with empty ChipTags", () => {
            mockPlanet.TagsManifest = null;
            const mock = setupChipMocks([
                { tag: "Music", id: "1" },
                { tag: "Art", id: "2" }
            ]);
            publisher.addTags();

            mock.setChips([{ tag: "Music", id: "1" }]);
            mock.handlers["chip.delete"]({}, { tag: "Art", id: "2" });

            expect(mock.getChips()).toEqual([{ tag: "Music", id: "1" }]);
        });

        it("should reject inherited Object.prototype tag names on chip.add", () => {
            const added = { tag: "toString" };
            const mock = setupChipMocks([added]);
            publisher.addTags();

            mock.handlers["chip.add"]({}, added);

            expect(mock.getChips()).toEqual([]);
            expect(added.id).toBeUndefined();
        });

        it("should accept valid user-addable tags and attach their manifest id on chip.add", () => {
            const added = { tag: "Music" };
            const mock = setupChipMocks([added]);
            publisher.addTags();

            mock.handlers["chip.add"]({}, added);

            expect(mock.getChips()).toEqual([{ tag: "Music", id: "1" }]);
        });
    });

    describe("offline recovery", () => {
        it("removes the banner and restores tag suggestions without rebinding events", () => {
            const manifest = mockPlanet.TagsManifest;

            mockPlanet.ConnectedToServer = false;
            mockPlanet.TagsManifest = null;

            const on = jest.fn();
            const selected = [{ tag: "Music", id: "1" }];
            const material_chip = jest.fn().mockReturnValue(selected);

            global.jQuery.mockReturnValue({ on, material_chip });

            document.body.insertAdjacentHTML("beforeend", '<div id="tagsadd"><input /></div>');

            publisher.init();

            expect(document.getElementById("publisher-offline-banner")).not.toBeNull();

            expect(publisher.ChipTags).toEqual({});
            expect(on).toHaveBeenCalledTimes(2);

            mockPlanet.ConnectedToServer = true;
            mockPlanet.TagsManifest = manifest;

            publisher.recoverFromOffline();
            publisher.recoverFromOffline();

            expect(document.getElementById("publisher-offline-banner")).toBeNull();

            expect(publisher.ChipTags).toEqual({
                Music: null,
                Art: null
            });

            expect(on).toHaveBeenCalledTimes(2);

            expect(material_chip).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: selected,
                    autocompleteOptions: expect.objectContaining({
                        data: {
                            Music: null,
                            Art: null
                        }
                    })
                })
            );
        });
    });

    describe("setTagInput", () => {
        it("should associate the publish tags label with the generated input", () => {
            document.body.innerHTML += `
                <div class="chips chips-initial" id="tagsadd">
                    <input class="input" />
                </div>
                <label id="publish-tags-label"></label>
            `;

            publisher.ChipTags = {
                Music: "1",
                Art: "2"
            };

            publisher.setTagInput([]);

            const input = document.querySelector("#tagsadd input");
            const label = document.getElementById("publish-tags-label");

            expect(input.id).toBe("publish-tags-input");
            expect(input.name).toBe("publish-tags");
            expect(label.htmlFor).toBe("publish-tags-input");
        });
    });

    describe("parseProject", () => {
        it("should extract block names from project JSON", () => {
            const tb = '[[0,"start",100,100,[null,1,null]],[1,"newnote",0,0,[0,2,3,null]]]';
            const result = publisher.parseProject(tb);
            expect(result).toContain("start");
            expect(result).toContain("newnote");
        });

        it("should handle array block names (e.g., [name, value])", () => {
            const tb = '[[0,["number",4],100,100,[null]]]';
            const result = publisher.parseProject(tb);
            expect(result).toContain("number");
        });

        it("should stop parsing when block[1] is a number", () => {
            const tb = '[[0,"start",100,100,[null]],[1,42,100,100,[null]]]';
            const result = publisher.parseProject(tb);
            expect(result).toBe("start");
        });

        it("should return empty string for invalid JSON", () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const result = publisher.parseProject("not json");
            expect(result).toBe("");
            consoleSpy.mockRestore();
        });

        it("should deduplicate block names", () => {
            const tb = '[[0,"start",100,100,[null]],[1,"start",100,100,[null]]]';
            const result = publisher.parseProject(tb);
            // Using a Set internally, so "start" should appear once
            expect(result).toBe("start");
        });

        it("should extract block names from an already-parsed project array", () => {
            const projectBlocks = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "newnote", 0, 0, [0, 2, 3, null]],
                [2, ["number", 4], 0, 0, [1]],
                [3, "hidden", 0, 0, [1, null]]
            ];
            const result = publisher.parseProject(projectBlocks);
            expect(result).toBe("start newnote number hidden");
        });

        it("should produce equivalent output for JSON string and parsed array representations", () => {
            const projectBlocks = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "newnote", 0, 0, [0, 2, 3, null]],
                [2, ["number", 4], 0, 0, [1]],
                [3, "hidden", 0, 0, [1, null]]
            ];
            const jsonResult = publisher.parseProject(JSON.stringify(projectBlocks));
            const arrayResult = publisher.parseProject(projectBlocks);
            expect(arrayResult).toBe(jsonResult);
            expect(arrayResult).toBe("start newnote number hidden");
        });

        it("should not mutate the input array", () => {
            const projectBlocks = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "newnote", 0, 0, [0, 2, 3, null]]
            ];
            const clone = JSON.parse(JSON.stringify(projectBlocks));
            publisher.parseProject(projectBlocks);
            expect(projectBlocks).toEqual(clone);
        });

        it("should apply window._mbBlockDisplayNames display-name mapping", () => {
            window._mbBlockDisplayNames = {
                start: "Start Block",
                newnote: "New Note"
            };
            const projectBlocks = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "newnote", 0, 0, [0, 2, 3, null]]
            ];
            try {
                const result = publisher.parseProject(projectBlocks);
                expect(result).toBe("Start Block New Note");
            } finally {
                delete window._mbBlockDisplayNames;
            }
        });

        it("should return empty string for empty array", () => {
            expect(publisher.parseProject([])).toBe("");
            expect(publisher.parseProject("[]")).toBe("");
        });

        it("should return empty string safely for null or undefined input", () => {
            expect(publisher.parseProject(null)).toBe("");
            expect(publisher.parseProject(undefined)).toBe("");
        });

        it("should return empty string safely for unsupported primitive input", () => {
            expect(publisher.parseProject(123)).toBe("");
            expect(publisher.parseProject(true)).toBe("");
        });

        it("should return empty string safely for unsupported object structures", () => {
            expect(publisher.parseProject({})).toBe("");
            expect(publisher.parseProject({ blocks: [] })).toBe("");
            expect(publisher.parseProject('{"not": "an array"}')).toBe("");
        });

        it("should skip malformed or non-array block entries safely", () => {
            const projectBlocks = [
                null,
                "not-a-block",
                [0, "start", 100, 100, [null, 1, null]],
                123,
                undefined,
                [1, null, 0, 0, []],
                [2, [], 0, 0, []],
                [3, [null], 0, 0, []],
                [4, [123], 0, 0, []],
                [5, "newnote", 0, 0, [0, 2, 3, null]],
                {}
            ];
            const result = publisher.parseProject(projectBlocks);
            expect(result).toBe("start newnote");
        });

        it("should skip array entries without a string block name and return empty string", () => {
            expect(publisher.parseProject([[0, []]])).toBe("");
            expect(publisher.parseProject([[0, [null]]])).toBe("");
            expect(publisher.parseProject([[0, [123]]])).toBe("");
            expect(publisher.parseProject([[0, null]])).toBe("");
            expect(publisher.parseProject([[0, undefined]])).toBe("");
        });
    });

    describe("publishProject with already-parsed ProjectData", () => {
        it("should correctly extract ProjectSearchKeywords when ProjectData is an already-parsed array", () => {
            const parsedBlocks = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "newnote", 0, 0, [0, 2, 3, null]]
            ];
            mockPlanet.LocalPlanet.ProjectTable["proj-parsed"] = {
                ProjectName: "Parsed Project",
                ProjectImage: "parsed.png",
                ProjectData: parsedBlocks,
                PublishedData: null,
                GitRepoData: null
            };

            document.getElementById("publish-id").value = "proj-parsed";
            document.getElementById("publish-title").value = "Parsed Project Title";
            document.getElementById("publish-description").value = "Valid project description";

            publisher.publishProject();

            expect(mockPlanet.ServerInterface.addProject).toHaveBeenCalledTimes(1);
            const sentPayload = JSON.parse(mockPlanet.ServerInterface.addProject.mock.calls[0][0]);
            expect(sentPayload.ProjectSearchKeywords).toBe("start newnote");
            expect(sentPayload.ProjectData).toEqual(parsedBlocks);
        });
    });

    describe("hideProgressBar", () => {
        it("should hide the progress bar", () => {
            publisher.hideProgressBar();
            expect(document.getElementById("publisher-progress").style.visibility).toBe("hidden");
        });
    });

    describe("throwError", () => {
        it("should display the error message", () => {
            publisher.throwError("Something went wrong");
            const el = document.getElementById("publisher-error");
            expect(el.textContent).toBe("Something went wrong");
            expect(el.style.display).toBe("initial");
        });
    });

    describe("publishProject validation", () => {
        it("should show error when title is empty", () => {
            document.getElementById("publish-title").value = "";
            document.getElementById("publish-description").value = "A description";
            document.getElementById("publish-id").value = "proj-1";

            publisher.publishProject();

            const titleLabel = document.getElementById("publish-title-label");
            expect(titleLabel.getAttribute("data-error")).toBe("This field is required");
        });

        it("should show error when title is too long", () => {
            document.getElementById("publish-title").value = "A".repeat(51);
            document.getElementById("publish-description").value = "A description";
            document.getElementById("publish-id").value = "proj-1";

            publisher.publishProject();

            const titleLabel = document.getElementById("publish-title-label");
            expect(titleLabel.getAttribute("data-error")).toBe("Title too long");
        });

        it("should show error when description is empty", () => {
            document.getElementById("publish-title").value = "Valid Title";
            document.getElementById("publish-description").value = "";
            document.getElementById("publish-id").value = "proj-1";

            publisher.publishProject();

            const descLabel = document.getElementById("publish-description-label");
            expect(descLabel.getAttribute("data-error")).toBe("This field is required");
        });

        it("should show error when description is too long", () => {
            document.getElementById("publish-title").value = "Valid Title";
            document.getElementById("publish-description").value = "D".repeat(1001);
            document.getElementById("publish-id").value = "proj-1";

            publisher.publishProject();

            const descLabel = document.getElementById("publish-description-label");
            expect(descLabel.getAttribute("data-error")).toBe("Description too long");
        });

        it.each([
            ["title", "   ", "Valid description", "publish-title-label"],
            ["description", "Valid Title", " \n\t ", "publish-description-label"]
        ])("should not publish when the %s is only spaces", (field, title, description, label) => {
            mockPlanet.LocalPlanet.ProjectTable["proj-spaces"] = {
                ProjectName: "Spaces",
                ProjectImage: "",
                ProjectData: [],
                PublishedData: null,
                GitRepoData: null
            };
            document.getElementById("publish-id").value = "proj-spaces";
            document.getElementById("publish-title").value = title;
            document.getElementById("publish-description").value = description;

            publisher.publishProject();

            expect(document.getElementById(label).getAttribute("data-error")).toBe(
                "This field is required"
            );
            expect(mockPlanet.ServerInterface.addProject).not.toHaveBeenCalled();
        });

        it("should hide progress bar on validation errors", () => {
            document.getElementById("publish-title").value = "";
            document.getElementById("publish-description").value = "";
            document.getElementById("publish-id").value = "proj-1";

            publisher.publishProject();

            expect(document.getElementById("publisher-progress").style.visibility).toBe("hidden");
        });
    });

    describe("afterPublishProject", () => {
        it("should update storage and refresh on success", () => {
            publisher.close = jest.fn();
            publisher.afterPublishProject({ success: true }, "proj-1", "New Name", {
                ProjectDescription: "desc",
                ProjectTags: ["1"]
            });

            expect(mockPlanet.ProjectStorage.addPublishedData).toHaveBeenCalledWith("proj-1", {
                ProjectDescription: "desc",
                ProjectTags: ["1"]
            });
            expect(mockPlanet.ProjectStorage.renameProject).toHaveBeenCalledWith(
                "proj-1",
                "New Name"
            );
            expect(publisher.close).toHaveBeenCalled();
            expect(mockPlanet.LocalPlanet.updateProjects).toHaveBeenCalled();
            expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalled();
        });

        it("should show error on failure", () => {
            const spy = jest.spyOn(publisher, "throwError");
            publisher.afterPublishProject(
                { success: false, error: "SERVER_DOWN" },
                "proj-1",
                "Name",
                {}
            );

            expect(spy).toHaveBeenCalledWith(expect.stringContaining("Server Error"));
            spy.mockRestore();
        });

        it("should show share box when IsShareLink is true", () => {
            document.body.innerHTML += '<div id="sharebox-proj-1" style="display:none;"></div>';
            publisher.close = jest.fn();
            publisher.IsShareLink = true;

            publisher.afterPublishProject({ success: true }, "proj-1", "Name", {});

            expect(document.getElementById("sharebox-proj-1").style.display).toBe("initial");
        });
    });

    describe("open", () => {
        const LIVE_MANIFEST = {
            music: { TagName: "Music", IsTagUserAddable: "1" },
            math: { TagName: "Math", IsTagUserAddable: "1" },
            art: { TagName: "Art", IsTagUserAddable: "1" }
        };

        it("titles the dialog with the translated publish string", () => {
            publisher.open("proj-1");
            expect(global._).toHaveBeenCalledWith("Publish project");
            expect(document.getElementById("publisher-ptitle").textContent).toBe("Publish project");
        });

        it("titles the dialog with the translated republish string", () => {
            publisher.open("proj-2");
            expect(global._).toHaveBeenCalledWith("Republish project");
            expect(document.getElementById("publisher-ptitle").textContent).toBe(
                "Republish project"
            );
        });

        it("pre-selects automatic tag suggestions when ProjectData is an already-parsed array", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            mockPlanet.analyzeProject.mockReturnValue([0, 1, 1, 0, 0, 4, 0, 0, 0, 0, 0]);
            const parsedBlocks = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "newnote", 0, 0, [0, 2, 3, null]]
            ];
            mockPlanet.LocalPlanet.ProjectTable["proj-parsed-tags"] = {
                ProjectName: "Parsed Tags Project",
                ProjectImage: "parsed.png",
                ProjectData: parsedBlocks,
                PublishedData: null,
                GitRepoData: null
            };

            const setTagsSpy = jest.spyOn(publisher, "setTags");
            const setTagInputSpy = jest
                .spyOn(publisher, "setTagInput")
                .mockImplementation(() => {});

            publisher.open("proj-parsed-tags");

            expect(setTagsSpy).toHaveBeenCalledWith(["music", "math"]);
            expect(setTagInputSpy).toHaveBeenCalledWith([
                { tag: "Music", id: "music" },
                { tag: "Math", id: "math" }
            ]);
        });

        it("pre-selects automatic tag suggestions when ProjectData is a JSON string", () => {
            mockPlanet.TagsManifest = LIVE_MANIFEST;
            mockPlanet.analyzeProject.mockReturnValue([0, 1, 1, 0, 0, 4, 0, 0, 0, 0, 0]);
            mockPlanet.LocalPlanet.ProjectTable["proj-json-tags"] = {
                ProjectName: "JSON Tags Project",
                ProjectImage: "json.png",
                ProjectData: '[[0,"start",100,100,[null,1,null]],[1,"newnote",0,0,[0,2,3,null]]]',
                PublishedData: null,
                GitRepoData: null
            };

            const setTagsSpy = jest.spyOn(publisher, "setTags");
            const setTagInputSpy = jest
                .spyOn(publisher, "setTagInput")
                .mockImplementation(() => {});

            publisher.open("proj-json-tags");

            expect(setTagsSpy).toHaveBeenCalledWith(["music", "math"]);
            expect(setTagInputSpy).toHaveBeenCalledWith([
                { tag: "Music", id: "music" },
                { tag: "Math", id: "math" }
            ]);
        });

        it("retains priority of existing saved tags (PublishedData.ProjectTags) over auto-detected tags with parsed array ProjectData", () => {
            mockPlanet.LocalPlanet.ProjectTable["proj-saved-tags-parsed"] = {
                ProjectName: "Saved Tags Project Parsed",
                ProjectImage: "saved.png",
                ProjectData: [[0, "start", 100, 100, [null, 1, null]]],
                PublishedData: {
                    ProjectDescription: "Saved description",
                    ProjectTags: ["1"]
                },
                GitRepoData: {
                    tags: ["2"]
                }
            };

            const setTagsSpy = jest.spyOn(publisher, "setTags");
            const setTagInputSpy = jest
                .spyOn(publisher, "setTagInput")
                .mockImplementation(() => {});

            publisher.open("proj-saved-tags-parsed");

            expect(setTagsSpy).toHaveBeenCalledWith(["1"]);
            expect(setTagInputSpy).toHaveBeenCalledWith([{ tag: "Music", id: "1" }]);
        });

        it("retains priority of existing saved tags (PublishedData.ProjectTags) over auto-detected tags with JSON string ProjectData", () => {
            mockPlanet.LocalPlanet.ProjectTable["proj-saved-tags-json"] = {
                ProjectName: "Saved Tags Project JSON",
                ProjectImage: "saved.png",
                ProjectData: '[[0,"start",100,100,[null,1,null]]]',
                PublishedData: {
                    ProjectDescription: "Saved description",
                    ProjectTags: ["1"]
                },
                GitRepoData: {
                    tags: ["2"]
                }
            };

            const setTagsSpy = jest.spyOn(publisher, "setTags");
            const setTagInputSpy = jest
                .spyOn(publisher, "setTagInput")
                .mockImplementation(() => {});

            publisher.open("proj-saved-tags-json");

            expect(setTagsSpy).toHaveBeenCalledWith(["1"]);
            expect(setTagInputSpy).toHaveBeenCalledWith([{ tag: "Music", id: "1" }]);
        });

        it("retains priority of Git repository tags over auto-detected tags when no published tags exist with parsed array ProjectData", () => {
            mockPlanet.LocalPlanet.ProjectTable["proj-git-tags-parsed"] = {
                ProjectName: "Git Tags Project Parsed",
                ProjectImage: "git.png",
                ProjectData: [[0, "start", 100, 100, [null, 1, null]]],
                PublishedData: null,
                GitRepoData: {
                    tags: ["2"]
                }
            };

            const setTagsSpy = jest.spyOn(publisher, "setTags");
            const setTagInputSpy = jest
                .spyOn(publisher, "setTagInput")
                .mockImplementation(() => {});

            publisher.open("proj-git-tags-parsed");

            expect(setTagsSpy).toHaveBeenCalledWith(["2"]);
            expect(setTagInputSpy).toHaveBeenCalledWith([{ tag: "Art", id: "2" }]);
        });

        it("retains priority of Git repository tags over auto-detected tags when no published tags exist with JSON string ProjectData", () => {
            mockPlanet.LocalPlanet.ProjectTable["proj-git-tags-json"] = {
                ProjectName: "Git Tags Project JSON",
                ProjectImage: "git.png",
                ProjectData: '[[0,"start",100,100,[null,1,null]]]',
                PublishedData: null,
                GitRepoData: {
                    tags: ["2"]
                }
            };

            const setTagsSpy = jest.spyOn(publisher, "setTags");
            const setTagInputSpy = jest
                .spyOn(publisher, "setTagInput")
                .mockImplementation(() => {});

            publisher.open("proj-git-tags-json");

            expect(setTagsSpy).toHaveBeenCalledWith(["2"]);
            expect(setTagInputSpy).toHaveBeenCalledWith([{ tag: "Art", id: "2" }]);
        });
    });

    describe("initSubmit", () => {
        it("should add click listener to publisher-submit button", () => {
            const btn = document.getElementById("publisher-submit");
            const spy = jest.spyOn(btn, "addEventListener");

            publisher.initSubmit();

            expect(spy).toHaveBeenCalledWith("click", expect.any(Function));
            spy.mockRestore();
        });
    });

    describe("init offline banner", () => {
        beforeEach(() => {
            jest.spyOn(publisher, "addTags").mockImplementation(() => {});
            jest.spyOn(publisher, "initSubmit").mockImplementation(() => {});
        });

        it("shows the offline banner as the first child when not connected", () => {
            publisher.Planet.ConnectedToServer = false;

            publisher.init();

            const content = document.getElementById("publisher-content");
            const banner = document.getElementById("publisher-offline-banner");
            expect(banner).not.toBeNull();
            expect(content.firstChild).toBe(banner);
            expect(banner.querySelector("svg")).not.toBeNull();
            expect(banner.querySelector("span").textContent).toContain("currently offline");
        });

        it("builds the warning icon as an SVG element before the message", () => {
            const svgNS = "http://www.w3.org/2000/svg";
            publisher.Planet.ConnectedToServer = false;

            publisher.init();

            const banner = document.getElementById("publisher-offline-banner");
            const icon = banner.firstElementChild;
            expect(icon.namespaceURI).toBe(svgNS);
            expect(icon.localName).toBe("svg");
            expect(icon.getAttribute("viewBox")).toBe("0 0 24 24");
            expect(icon.getAttribute("width")).toBe("16");
            expect(icon.getAttribute("height")).toBe("16");
            const path = icon.firstElementChild;
            expect(path.namespaceURI).toBe(svgNS);
            expect(path.localName).toBe("path");
            expect(path.getAttribute("d")).toMatch(/^M12 2C6\.48 2/);
            expect(icon.nextElementSibling.tagName).toBe("SPAN");
            expect(banner.children).toHaveLength(2);
        });

        it("treats the translated text as plain text, not markup", () => {
            global._.mockImplementationOnce(() => "<b>offline</b>");
            publisher.Planet.ConnectedToServer = false;

            publisher.init();

            const span = document.querySelector("#publisher-offline-banner span");
            expect(span.textContent).toBe("<b>offline</b>");
            expect(span.querySelector("b")).toBeNull();
        });

        it("does not show the banner when connected", () => {
            publisher.Planet.ConnectedToServer = true;

            publisher.init();

            expect(document.getElementById("publisher-offline-banner")).toBeNull();
        });
    });
});
