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
global.hideOnClickOutside = jest.fn();
global.toggleExpandable = jest.fn();
global.updateCheckboxes = jest.fn();
global.ClipboardJS = jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    destroy: jest.fn()
}));
global.jQuery = jest.fn(() => ({
    tooltip: jest.fn()
}));

const { GlobalCard } = require("../GlobalCard");

describe("GlobalCard", () => {
    let card;
    let mockPlanet;

    beforeEach(() => {
        jest.clearAllMocks();
        document.body.innerHTML = '<div id="global-projects"></div>';

        mockPlanet = {
            ProjectStorage: {
                isLiked: jest.fn().mockReturnValue(false),
                like: jest.fn()
            },
            GlobalPlanet: {
                pendingLikes: new Set(),
                cache: {
                    "test-id-1": {
                        ProjectName: "Test Project",
                        ProjectImage: "test-image.png",
                        ProjectIsMusicBlocks: 1,
                        ProjectLikes: 5,
                        ProjectTags: ["1", "2"]
                    }
                },
                ProjectViewer: { open: jest.fn() },
                openGlobalProject: jest.fn(),
                mergeGlobalProject: jest.fn()
            },
            ServerInterface: {
                likeProject: jest.fn(),
                getProjectDetails: jest.fn()
            },
            TagsManifest: {
                1: { TagName: "Music" },
                2: { TagName: "Art" }
            },
            SaveInterface: {
                showToast: jest.fn()
            }
        };

        card = new GlobalCard(mockPlanet);
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    describe("constructor", () => {
        it("should initialize with default values", () => {
            expect(card.Planet).toBe(mockPlanet);
            expect(card.ProjectData).toBeNull();
            expect(card.id).toBeNull();
            expect(card.likePending).toBe(false);
            expect(card.clipboard).toBeNull();
        });

        it("should have placeholder image paths", () => {
            expect(card.PlaceholderMBImage).toBe("images/mbgraphic.png");
            expect(card.PlaceholderTBImage).toBe("images/tbgraphic.png");
        });

        it("should contain renderData HTML template", () => {
            expect(card.renderData).toContain("{ID}");
            expect(card.renderData).toContain("card-image");
            expect(card.renderData).toContain("card-content");
            expect(card.renderData).toContain("card-action");
        });
    });

    describe("init", () => {
        it("should set id and ProjectData from cache", () => {
            card.init("test-id-1");
            expect(card.id).toBe("test-id-1");
            expect(card.ProjectData).toBe(mockPlanet.GlobalPlanet.cache["test-id-1"]);
        });

        it("should set the correct project data", () => {
            card.init("test-id-1");
            expect(card.ProjectData.ProjectName).toBe("Test Project");
            expect(card.ProjectData.ProjectLikes).toBe(5);
        });
    });

    describe("showToast", () => {
        it("should call SaveInterface.showToast with the message", () => {
            card.showToast("Test message");
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith("Test message", false);
        });

        it("should not throw when SaveInterface is not available", () => {
            card.Planet = {};
            expect(() => card.showToast("msg")).not.toThrow();
        });

        it("should forward error flag to SaveInterface.showToast", () => {
            card.showToast("Error!", true);
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith("Error!", true);
        });
    });

    describe("render", () => {
        it("replaces the old card with fresh metadata without moving its neighbours", () => {
            card.init("test-id-1");
            card.render();
            const container = document.getElementById("global-projects");
            const neighbour = document.createElement("div");
            container.appendChild(neighbour);
            mockPlanet.GlobalPlanet.cache["test-id-1"] = {
                ...card.ProjectData,
                ProjectName: "Updated project"
            };
            card.cleanup();
            const replacement = new GlobalCard(mockPlanet);
            replacement.init("test-id-1");
            replacement.render(card.element);
            expect(container.children).toHaveLength(2);
            expect(container.firstElementChild.textContent).toContain("Updated project");
            expect(container.lastElementChild).toBe(neighbour);
        });

        it("should render card into global-projects container", () => {
            card.init("test-id-1");
            card.render();

            const container = document.getElementById("global-projects");
            expect(container.children.length).toBeGreaterThan(0);
        });

        it("should initialize tooltips only for the newly rendered card", () => {
            const tooltip = jest.fn();
            const previousJQuery = global.jQuery;
            global.jQuery = jest.fn(() => ({ tooltip }));

            try {
                card.init("test-id-1");
                card.render();

                const initializedElements = global.jQuery.mock.calls[0][0];
                expect(initializedElements).toBeInstanceOf(NodeList);
                expect(initializedElements.length).toBeGreaterThan(0);
                expect(Array.from(initializedElements).every(element => element.isConnected)).toBe(
                    true
                );
                expect(tooltip).toHaveBeenCalledWith({ delay: 50 });
            } finally {
                global.jQuery = previousJQuery;
            }
        });

        it("should set the project image from ProjectData", () => {
            card.init("test-id-1");
            card.render();

            const img = document.getElementById("global-project-image-test-id-1");
            expect(img.src).toContain("test-image.png");
        });

        it("should set the project title", () => {
            card.init("test-id-1");
            card.render();

            const title = document.getElementById("global-project-title-test-id-1");
            expect(title.textContent).toBe("Test Project");
        });

        it("should set the like count", () => {
            card.init("test-id-1");
            card.render();

            const likes = document.getElementById("global-project-likes-test-id-1");
            expect(likes.textContent).toBe("5");
        });

        it("should render tags as chip elements", () => {
            card.init("test-id-1");
            card.render();

            const tagContainer = document.getElementById("global-project-tags-test-id-1");
            const chips = tagContainer.querySelectorAll(".chipselect");
            expect(chips.length).toBe(2);
            expect(chips[0].textContent).toBe("Music");
            expect(chips[1].textContent).toBe("Art");
        });

        it("should show three full tags and the remaining tag count", () => {
            mockPlanet.GlobalPlanet.cache["test-id-1"].ProjectTags = [
                "1",
                "2",
                "long-tag-full-name",
                "4",
                "5"
            ];
            card.init("test-id-1");
            card.render();

            const tagContainer = document.getElementById("global-project-tags-test-id-1");
            expect(
                tagContainer.querySelectorAll(".chipselect:not(.global-tags-more)")
            ).toHaveLength(3);
            const visibleTags = tagContainer.querySelectorAll(".chipselect:not(.global-tags-more)");
            expect(visibleTags[2].textContent).toBe("Long-tag-full-name");

            const moreTags = tagContainer.querySelector(".global-tags-more");
            expect(moreTags.textContent).toBe("+2");
            moreTags.click();
            expect(mockPlanet.GlobalPlanet.ProjectViewer.open).toHaveBeenCalledWith("test-id-1");
        });

        it("should use placeholder image when ProjectImage is null", () => {
            mockPlanet.GlobalPlanet.cache["test-id-1"].ProjectImage = null;
            card.init("test-id-1");
            card.render();

            const img = document.getElementById("global-project-image-test-id-1");
            expect(img.src).toContain("mbgraphic.png");
        });

        it("should use TurtleBlocks placeholder when not MusicBlocks", () => {
            mockPlanet.GlobalPlanet.cache["test-id-1"].ProjectImage = "";
            mockPlanet.GlobalPlanet.cache["test-id-1"].ProjectIsMusicBlocks = 0;
            card.init("test-id-1");
            card.render();

            const img = document.getElementById("global-project-image-test-id-1");
            expect(img.src).toContain("tbgraphic.png");
        });

        it("should set like icon to favorite when project is liked", () => {
            mockPlanet.ProjectStorage.isLiked.mockReturnValue(true);
            card.init("test-id-1");
            card.render();

            const likeIcon = document.getElementById("global-like-icon-test-id-1");
            expect(likeIcon.textContent).toBe("favorite");
        });

        it("should set like icon to favorite_border when project is not liked", () => {
            mockPlanet.ProjectStorage.isLiked.mockReturnValue(false);
            card.init("test-id-1");
            card.render();

            const likeIcon = document.getElementById("global-like-icon-test-id-1");
            expect(likeIcon.textContent).toBe("favorite_border");
        });

        it("should call updateCheckboxes after rendering", () => {
            card.init("test-id-1");
            card.render();
            expect(global.updateCheckboxes).toHaveBeenCalledWith("global-sharebox-test-id-1");
        });

        it("builds the share URL from the current host", () => {
            card.init("test-id-1");
            card.render();

            const shareInput = document.querySelector("#global-sharebox-test-id-1 .shareurlinput");
            const copyButton = document.querySelector("#global-sharebox-test-id-1 .copyshareurl");
            const expectedBase = `${window.location.origin}/index.html?repo=test-id-1`;

            expect(shareInput.getAttribute("data-originalurl")).toBe(expectedBase);
            expect(copyButton.getAttribute("data-clipboard-text")).toBe(`${expectedBase}&run=True`);
            expect(shareInput.getAttribute("data-originalurl")).not.toContain(
                "musicblocks.sugarlabs.org"
            );
        });

        describe("share URL when Planet is opened directly", () => {
            const originalPath = window.location.pathname;

            afterEach(() => window.history.replaceState(null, "", originalPath));

            it.each([
                ["/planet/index.html", "/index.html"],
                ["/planet/", "/index.html"],
                ["/planet", "/index.html"],
                ["/musicblocks/planet/index.html", "/musicblocks/index.html"]
            ])("maps the Planet path %s to %s", (pathname, expected) => {
                window.history.replaceState(null, "", pathname);
                card.init("test-id-1");

                expect(card._getProjectShareUrl()).toBe(
                    `${window.location.origin}${expected}?repo=test-id-1`
                );
            });
        });

        describe("share URL inside the Music Blocks iframe", () => {
            const originalParent = Object.getOwnPropertyDescriptor(window, "parent");

            afterEach(() => {
                Object.defineProperty(window, "parent", originalParent);
            });

            function setParent(descriptor) {
                Object.defineProperty(window, "parent", { configurable: true, ...descriptor });
            }

            it.each([
                ["/", "/index.html"],
                ["/index.html", "/index.html"],
                ["/musicblocks", "/musicblocks/index.html"],
                ["/musicblocks/index.html", "/musicblocks/index.html"],
                ["", "/index.html"]
            ])("maps the parent path %j to %s", (pathname, expected) => {
                setParent({ value: { location: { origin: "https://example.org", pathname } } });
                card.init("test-id-1");

                expect(card._getProjectShareUrl()).toBe(
                    `https://example.org${expected}?repo=test-id-1`
                );
            });

            it("falls back to its own location when the parent's cannot be read", () => {
                setParent({
                    value: {
                        get location() {
                            throw new Error("Blocked a cross-origin frame");
                        }
                    }
                });
                card.init("test-id-1");

                expect(card._getProjectShareUrl()).toBe(
                    `${window.location.origin}/index.html?repo=test-id-1`
                );
            });
        });

        it("should initialize ClipboardJS", () => {
            card.init("test-id-1");
            card.render();
            expect(global.ClipboardJS).toHaveBeenCalled();
        });

        it("sanitizes malicious project IDs to prevent DOM XSS and selector injection", () => {
            const xssId = 'evil"><img src="x" onerror="alert(1)"><div data-x="';
            mockPlanet.GlobalPlanet.cache[xssId] = {
                ProjectName: "Evil Project",
                ProjectImage: "test-image.png",
                ProjectIsMusicBlocks: 1,
                ProjectLikes: 0,
                ProjectTags: []
            };
            card.init(xssId);
            card.render();

            const container = document.getElementById("global-projects");
            expect(container.querySelectorAll('img[src="x"]')).toHaveLength(0);
            expect(container.querySelectorAll("[onerror]")).toHaveLength(0);
            expect(document.getElementById(`global-project-title-${xssId}`).textContent).toBe(
                "Evil Project"
            );
            const passedTarget = global.ClipboardJS.mock.calls[0][0];
            expect(passedTarget).toBeInstanceOf(HTMLElement);
            expect(passedTarget.classList.contains("copyshareurl")).toBe(true);
        });

        it("preserves regex replacement tokens like $& literally in project IDs", () => {
            const dollarId = "proj$&1";
            mockPlanet.GlobalPlanet.cache[dollarId] = {
                ProjectName: "Dollar Project",
                ProjectImage: "test-image.png",
                ProjectIsMusicBlocks: 1,
                ProjectLikes: 2,
                ProjectTags: []
            };
            card.init(dollarId);
            card.render();

            expect(document.getElementById(`global-project-title-${dollarId}`).textContent).toBe(
                "Dollar Project"
            );
        });

        it("should render advanced options toggle as a button without inline onclick and attach click listener", () => {
            card.init("test-id-1");
            card.render();

            const toggleBtn = document.getElementById("global-advanced-toggle-test-id-1");
            expect(toggleBtn).not.toBeNull();
            expect(toggleBtn.tagName).toBe("BUTTON");
            expect(toggleBtn.getAttribute("type")).toBe("button");
            expect(toggleBtn.getAttribute("onclick")).toBeNull();

            toggleBtn.click();
            expect(global.toggleExpandable).toHaveBeenCalledWith(
                "global-advanced-test-id-1",
                "shareurl-advanced"
            );
        });

        it("keeps the owning card above neighboring cards while the share popup is open", () => {
            card.init("test-id-1");
            card.render();

            const shareButton = document.getElementById("global-project-share-test-id-1");
            const projectCard = shareButton.closest(".card");

            shareButton.click();

            expect(projectCard.classList.contains("share-popup-open")).toBe(true);

            shareButton.click();

            expect(projectCard.classList.contains("share-popup-open")).toBe(false);
        });

        it("repositions an open share popup on viewport changes using requestAnimationFrame", () => {
            card.init("test-id-1");

            const positionSpy = jest.spyOn(card, "_positionShareCard");
            const frameCallbacks = [];

            const requestFrameSpy = jest
                .spyOn(window, "requestAnimationFrame")
                .mockImplementation(callback => {
                    frameCallbacks.push(callback);
                    return frameCallbacks.length;
                });

            card.render();

            const shareButton = document.getElementById("global-project-share-test-id-1");

            shareButton.click();

            expect(positionSpy).toHaveBeenCalledTimes(1);

            window.dispatchEvent(new Event("resize"));
            window.dispatchEvent(new Event("scroll"));

            // Multiple viewport events before the next frame should schedule only one update.
            expect(requestFrameSpy).toHaveBeenCalledTimes(1);
            expect(positionSpy).toHaveBeenCalledTimes(1);

            frameCallbacks[0]();

            expect(positionSpy).toHaveBeenCalledTimes(2);

            // After that frame finishes, another viewport change may schedule another update.
            window.dispatchEvent(new Event("scroll"));

            expect(requestFrameSpy).toHaveBeenCalledTimes(2);

            frameCallbacks[1]();

            expect(positionSpy).toHaveBeenCalledTimes(3);

            shareButton.click();

            requestFrameSpy.mockRestore();
        });

        it("stops repositioning after the share popup is closed", () => {
            card.init("test-id-1");

            const positionSpy = jest.spyOn(card, "_positionShareCard");

            card.render();

            const shareButton = document.getElementById("global-project-share-test-id-1");

            shareButton.click();

            expect(positionSpy).toHaveBeenCalledTimes(1);

            shareButton.click();

            window.dispatchEvent(new Event("resize"));
            window.dispatchEvent(new Event("scroll"));

            expect(positionSpy).toHaveBeenCalledTimes(1);
            expect(card._shareRepositionHandler).toBeNull();
        });

        it("stops repositioning when the share popup is dismissed outside", () => {
            card.init("test-id-1");

            const positionSpy = jest.spyOn(card, "_positionShareCard");

            card.render();

            const shareButton = document.getElementById("global-project-share-test-id-1");

            shareButton.click();

            expect(positionSpy).toHaveBeenCalledTimes(1);

            const onHide = global.hideOnClickOutside.mock.calls[0][2];

            expect(typeof onHide).toBe("function");

            onHide();

            window.dispatchEvent(new Event("resize"));
            window.dispatchEvent(new Event("scroll"));

            expect(positionSpy).toHaveBeenCalledTimes(1);
            expect(card._shareRepositionHandler).toBeNull();
        });

        it("cancels a pending reposition frame when the share popup closes", () => {
            card.init("test-id-1");

            const frameCallback = jest.fn();

            const requestFrameSpy = jest
                .spyOn(window, "requestAnimationFrame")
                .mockImplementation(callback => {
                    frameCallback.mockImplementation(callback);
                    return 123;
                });

            const cancelFrameSpy = jest
                .spyOn(window, "cancelAnimationFrame")
                .mockImplementation(() => {});

            card.render();

            const shareButton = document.getElementById("global-project-share-test-id-1");

            shareButton.click();

            window.dispatchEvent(new Event("scroll"));

            expect(requestFrameSpy).toHaveBeenCalledTimes(1);
            expect(card._shareRepositionFrame).toBe(123);

            shareButton.click();

            expect(cancelFrameSpy).toHaveBeenCalledWith(123);
            expect(card._shareRepositionFrame).toBeNull();
            expect(card._shareRepositionHandler).toBeNull();

            requestFrameSpy.mockRestore();
            cancelFrameSpy.mockRestore();
        });
    });

    describe("_positionShareCard", () => {
        it("positions the share card above when there is not enough space below", () => {
            const shareBox = document.createElement("div");
            const trigger = document.createElement("button");

            Object.defineProperty(window, "innerHeight", {
                configurable: true,
                value: 800
            });

            trigger.getBoundingClientRect = jest.fn(() => ({
                top: 700,
                bottom: 740
            }));

            shareBox.getBoundingClientRect = jest.fn(() => ({
                left: 100,
                width: 350,
                height: 200
            }));

            card._positionShareCard(shareBox, trigger);

            expect(shareBox.classList.contains("share-card-above")).toBe(true);
            expect(shareBox.classList.contains("share-card-below")).toBe(false);
            expect(shareBox.style.maxHeight).toBe("692px");
        });

        it("positions the share card below when enough space is available", () => {
            const shareBox = document.createElement("div");
            const trigger = document.createElement("button");

            Object.defineProperty(window, "innerHeight", {
                configurable: true,
                value: 800
            });

            trigger.getBoundingClientRect = jest.fn(() => ({
                top: 200,
                bottom: 240
            }));

            shareBox.getBoundingClientRect = jest.fn(() => ({
                left: 100,
                width: 350,
                height: 200
            }));

            card._positionShareCard(shareBox, trigger);

            expect(shareBox.classList.contains("share-card-below")).toBe(true);
            expect(shareBox.classList.contains("share-card-above")).toBe(false);
            expect(shareBox.style.maxHeight).toBe("552px");
        });

        it("clamps the share card horizontally inside the viewport", () => {
            const container = document.createElement("div");
            const shareBox = document.createElement("div");
            const trigger = document.createElement("button");

            container.appendChild(shareBox);

            Object.defineProperty(window, "innerWidth", {
                configurable: true,
                value: 1024
            });

            Object.defineProperty(window, "innerHeight", {
                configurable: true,
                value: 800
            });

            trigger.getBoundingClientRect = jest.fn(() => ({
                top: 200,
                bottom: 240
            }));

            shareBox.getBoundingClientRect = jest.fn(() => ({
                left: -30,
                width: 350,
                height: 200
            }));

            container.getBoundingClientRect = jest.fn(() => ({
                left: 0
            }));

            card._positionShareCard(shareBox, trigger);

            expect(shareBox.style.left).toBe("12px");
            expect(shareBox.style.right).toBe("auto");
        });

        it("clears the previous max height before measuring again", () => {
            const shareBox = document.createElement("div");
            const trigger = document.createElement("button");

            shareBox.style.maxHeight = "100px";

            Object.defineProperty(window, "innerWidth", {
                configurable: true,
                value: 1024
            });

            Object.defineProperty(window, "innerHeight", {
                configurable: true,
                value: 800
            });

            trigger.getBoundingClientRect = jest.fn(() => ({
                top: 500,
                bottom: 540
            }));

            shareBox.getBoundingClientRect = jest.fn(() => {
                expect(shareBox.style.maxHeight).toBe("");

                return {
                    left: 100,
                    width: 350,
                    height: 300
                };
            });

            card._positionShareCard(shareBox, trigger);

            expect(shareBox.getBoundingClientRect).toHaveBeenCalled();
            expect(shareBox.classList.contains("share-card-above")).toBe(true);
            expect(shareBox.classList.contains("share-card-below")).toBe(false);
            expect(shareBox.style.maxHeight).toBe("492px");
        });
    });

    describe("cleanup", () => {
        it("should destroy clipboard and nullify references", () => {
            const mockClipboard = { destroy: jest.fn() };
            card.clipboard = mockClipboard;
            card.cleanup();

            expect(mockClipboard.destroy).toHaveBeenCalled();
            expect(card.clipboard).toBeNull();
            expect(card.ProjectData).toBeNull();
            expect(card.Planet).toBeNull();
        });

        it("should remove tooltips initialized for the card", () => {
            card.init("test-id-1");
            card.render();
            const tooltipped = card._tooltipped;

            card.cleanup();

            expect(global.jQuery).toHaveBeenLastCalledWith(tooltipped);
            expect(global.jQuery.mock.results.at(-1).value.tooltip).toHaveBeenCalledWith("remove");
            expect(card._tooltipped).toBeNull();
        });

        it("should handle cleanup when no clipboard or timeout exist", () => {
            expect(() => card.cleanup()).not.toThrow();
            expect(card.ProjectData).toBeNull();
        });
    });

    describe("like", () => {
        beforeEach(() => {
            card.init("test-id-1");
        });

        it("should do nothing when likePending is true", () => {
            card.likePending = true;
            card.like();
            expect(mockPlanet.ServerInterface.likeProject).not.toHaveBeenCalled();
        });

        it("should send the like immediately", () => {
            card.like();
            expect(card.likePending).toBe(true);
            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledWith(
                "test-id-1",
                true,
                expect.any(Function)
            );
        });

        it("should replace the optimistic count with the server count", () => {
            card.init("test-id-1");
            card.render();
            mockPlanet.ServerInterface.likeProject.mockImplementation((id, like, callback) => {
                callback({ success: true, likes: 1 });
            });

            card.like();

            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("1");
            expect(card.ProjectData.ProjectLikes).toBe(1);
        });

        it("should restore the previous liked state and count when the request fails", () => {
            card.init("test-id-1");
            card.render();
            mockPlanet.ServerInterface.likeProject.mockImplementation((id, like, callback) => {
                callback({ success: false });
            });

            card.like();

            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("5");
            expect(mockPlanet.ProjectStorage.like).toHaveBeenLastCalledWith("test-id-1", false);
        });

        it("should unlike when project is already liked", () => {
            mockPlanet.ProjectStorage.isLiked.mockReturnValue(true);
            card.like();
            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledWith(
                "test-id-1",
                false,
                expect.any(Function)
            );
        });

        it("should finish a like after the card is removed", () => {
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").innerHTML = "";

            const callback = mockPlanet.ServerInterface.likeProject.mock.calls[0][2];
            expect(() => callback({ success: true })).not.toThrow();
            expect(mockPlanet.ProjectStorage.like).toHaveBeenCalledWith("test-id-1", true);
        });

        it("should roll back a failed like after the card is removed", () => {
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").innerHTML = "";

            mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success: false });
            expect(mockPlanet.ProjectStorage.like).toHaveBeenLastCalledWith("test-id-1", false);
            expect(mockPlanet.GlobalPlanet.pendingLikes.size).toBe(0);
        });

        it("should not change a newly rendered server count on failure", () => {
            const liked = {};
            mockPlanet.ProjectStorage.isLiked.mockImplementation(id => liked[id] === true);
            mockPlanet.ProjectStorage.like.mockImplementation((id, value) => {
                liked[id] = value;
            });
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").innerHTML = "";
            const newCard = new GlobalCard(mockPlanet);
            newCard.init("test-id-1");
            newCard.render();

            expect(document.getElementById("global-like-icon-test-id-1").textContent).toBe(
                "favorite"
            );
            mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success: false });
            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("5");
            expect(document.getElementById("global-like-icon-test-id-1").textContent).toBe(
                "favorite_border"
            );
        });

        it("should update a replacement card with the server count on success", () => {
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").innerHTML = "";
            const newCard = new GlobalCard(mockPlanet);
            newCard.init("test-id-1");
            newCard.render();

            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("5");

            mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({
                success: true,
                likes: 6
            });

            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("6");
            expect(newCard.ProjectData.ProjectLikes).toBe(6);
        });

        it("should refresh a replaced cache entry after the like succeeds", () => {
            const liked = {};
            mockPlanet.ProjectStorage.isLiked.mockImplementation(id => liked[id] === true);
            mockPlanet.ProjectStorage.like.mockImplementation((id, value) => {
                liked[id] = value;
            });
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").innerHTML = "";
            mockPlanet.GlobalPlanet.cache["test-id-1"] = {
                ...mockPlanet.GlobalPlanet.cache["test-id-1"],
                ProjectLikes: 5
            };
            const newCard = new GlobalCard(mockPlanet);
            newCard.init("test-id-1");
            newCard.render();

            mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success: true, likes: 6 });
            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("6");
            expect(mockPlanet.ServerInterface.getProjectDetails).toHaveBeenCalledWith(
                "test-id-1",
                expect.any(Function),
                true,
                false
            );
            // The replacement might have been fetched after a newer server update.
            expect(newCard.ProjectData.ProjectLikes).toBe(5);
            newCard.like();
            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledTimes(1);
            expect(mockPlanet.GlobalPlanet.pendingLikes.has("test-id-1")).toBe(true);
            mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1]({
                success: true,
                data: { ProjectLikes: 7 }
            });
            expect(mockPlanet.GlobalPlanet.cache["test-id-1"].ProjectLikes).toBe(7);
            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("7");
            newCard.like();
            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenLastCalledWith(
                "test-id-1",
                false,
                expect.any(Function)
            );
        });

        it("should release the like guard if a replacement count cannot be refreshed", () => {
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").innerHTML = "";
            mockPlanet.GlobalPlanet.cache["test-id-1"] = {
                ...mockPlanet.GlobalPlanet.cache["test-id-1"]
            };
            const newCard = new GlobalCard(mockPlanet);
            newCard.init("test-id-1");
            newCard.render();

            mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success: true, likes: 6 });
            expect(mockPlanet.GlobalPlanet.pendingLikes.has("test-id-1")).toBe(true);
            mockPlanet.ServerInterface.getProjectDetails.mock.calls[0][1]({
                success: false,
                error: "CONNECTION_FAILED"
            });
            expect(mockPlanet.GlobalPlanet.pendingLikes.has("test-id-1")).toBe(false);
            newCard.like();
            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledTimes(2);
        });

        it("should ignore a replacement card's like while the first request is pending", () => {
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").innerHTML = "";

            const newCard = new GlobalCard(mockPlanet);
            newCard.init("test-id-1");
            newCard.render();
            newCard.like();

            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledTimes(1);
        });

        it.each([true, false])(
            "should keep the stored like state consistent when the first request resolves (success=%s)",
            success => {
                const liked = {};
                mockPlanet.ProjectStorage.isLiked.mockImplementation(id => liked[id] === true);
                mockPlanet.ProjectStorage.like.mockImplementation((id, value) => {
                    liked[id] = value;
                });

                card.render();
                card.like();
                expect(liked["test-id-1"]).toBe(true);
                card.cleanup();
                document.getElementById("global-projects").innerHTML = "";

                const newCard = new GlobalCard(mockPlanet);
                newCard.init("test-id-1");
                newCard.render();
                newCard.like();

                mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success });

                expect(liked["test-id-1"]).toBe(success);
                expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledTimes(1);
            }
        );

        it.each([true, false])(
            "should allow a replacement to %s after the pending like settles",
            success => {
                const liked = {};
                mockPlanet.ProjectStorage.isLiked.mockImplementation(id => liked[id] === true);
                mockPlanet.ProjectStorage.like.mockImplementation((id, value) => {
                    liked[id] = value;
                });
                card.render();
                card.like();
                mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success });
                card.cleanup();
                document.getElementById("global-projects").innerHTML = "";

                const newCard = new GlobalCard(mockPlanet);
                newCard.init("test-id-1");
                newCard.render();
                newCard.like();

                expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledTimes(2);
                expect(mockPlanet.ServerInterface.likeProject).toHaveBeenLastCalledWith(
                    "test-id-1",
                    !success,
                    expect.any(Function)
                );
            }
        );

        it("should roll back the optimistic count and icon when a like fails", () => {
            card.render();
            card.like();
            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("6");

            mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success: false });

            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("5");
            expect(document.getElementById("global-like-icon-test-id-1").textContent).toBe(
                "favorite_border"
            );
        });
    });

    describe("afterLike", () => {
        it("should call setLike on success", () => {
            card.init("test-id-1");
            card.render();

            card.afterLike({ success: true }, true);
            expect(mockPlanet.ProjectStorage.like).toHaveBeenCalledWith("test-id-1", true);
        });

        it("should call setLike even on error (current behavior)", () => {
            card.init("test-id-1");
            card.render();

            card.afterLike({ success: false, error: "ERROR_ACTION_NOT_PERMITTED" }, false);
            expect(mockPlanet.ProjectStorage.like).toHaveBeenCalledWith("test-id-1", false);
        });
    });

    describe("setLike", () => {
        beforeEach(() => {
            card.init("test-id-1");
            card.render();
        });

        it("should increment likes count and set icon to favorite when liking", () => {
            card.setLike(true);
            const likes = document.getElementById("global-project-likes-test-id-1");
            const icon = document.getElementById("global-like-icon-test-id-1");
            expect(likes.textContent).toBe("6");
            expect(icon.textContent).toBe("favorite");
        });

        it("should decrement likes count and set icon to favorite_border when unliking", () => {
            card.setLike(false);
            const likes = document.getElementById("global-project-likes-test-id-1");
            const icon = document.getElementById("global-like-icon-test-id-1");
            expect(likes.textContent).toBe("4");
            expect(icon.textContent).toBe("favorite_border");
        });
    });
});
