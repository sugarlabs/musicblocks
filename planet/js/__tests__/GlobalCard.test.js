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
    modal: jest.fn(),
    tooltip: jest.fn()
}));

const fs = require("fs");
const path = require("path");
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
                likeProject: jest.fn()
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
        it("makes the share and copy actions named keyboard buttons without duplicate activation", () => {
            const before = global.makeKeyboardAccessible;
            global.makeKeyboardAccessible =
                require("../../../js/utils/dom-helpers").makeKeyboardAccessible;
            try {
                card.init("test-id-1");
                card.render();
                const box = document.getElementById("global-sharebox-test-id-1");
                const share = document.getElementById("global-project-share-test-id-1");
                const copy = box.querySelector(".copyshareurl");
                const press = (el, key, repeat = false) =>
                    el.dispatchEvent(
                        new KeyboardEvent("keydown", {
                            key,
                            repeat,
                            bubbles: true,
                            cancelable: true
                        })
                    );
                for (const el of [share, copy]) {
                    expect(el.getAttribute("role")).toBe("button");
                    expect(el.tabIndex).toBe(0);
                    expect(el.getAttribute("aria-label")).toBe(el.getAttribute("data-tooltip"));
                }
                press(share, "Enter");
                expect(box.style.display).not.toBe("none");
                const copied = jest.fn();
                copy.addEventListener("click", copied);
                press(copy, " ");
                press(copy, " ", true);
                press(copy, "a");
                expect(copied).toHaveBeenCalledTimes(1);
                press(share, " ");
                expect(box.style.display).toBe("none");
            } finally {
                if (before === undefined) delete global.makeKeyboardAccessible;
                else global.makeKeyboardAccessible = before;
            }
        });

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

        it.each([
            [true, "Unlike project"],
            [false, "Like project"]
        ])("should set the like tooltip from the saved state (liked: %s)", (liked, text) => {
            mockPlanet.ProjectStorage.isLiked.mockReturnValue(liked);
            card.init("test-id-1");
            card.render();

            const button = document.getElementById("global-project-like-test-id-1");
            expect(button.getAttribute("data-tooltip")).toBe(text);
            expect(global._).toHaveBeenCalledWith(text);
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
            jest.useFakeTimers();
            card.init("test-id-1");
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it("sends one queued like even when a replacement card is clicked", () => {
            card.render();
            card.like();
            card.cleanup();
            const replacement = new GlobalCard(mockPlanet);
            replacement.init("test-id-1");
            replacement.render(card.element);
            replacement.like();
            jest.advanceTimersByTime(1000);
            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledTimes(1);
            expect(mockPlanet.ProjectStorage.like).toHaveBeenCalledTimes(1);
        });

        it.each([true, false])("settles an in-flight like after replacement (%s)", success => {
            card.render();
            card.like();
            jest.advanceTimersByTime(500);
            const complete = mockPlanet.ServerInterface.likeProject.mock.calls[0][2];
            const gallery = mockPlanet.GlobalPlanet;
            gallery.cache[card.id] = { ...card.ProjectData, ProjectLikes: 8 };
            card.cleanup();
            const replacement = new GlobalCard(mockPlanet);
            replacement.init("test-id-1");
            replacement.render(card.element);
            complete({ success, likes: 9 });
            expect(gallery.pendingLikes.size).toBe(0);
            expect(replacement.ProjectData.ProjectLikes).toBe(success ? 9 : 8);
            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe(
                success ? "9" : "8"
            );
            expect(mockPlanet.ProjectStorage.like).toHaveBeenLastCalledWith("test-id-1", success);
        });

        it("rolls back a failed like after a refresh removes the card", () => {
            card.render();
            card.like();
            card.cleanup();
            document.getElementById("global-projects").replaceChildren();
            jest.advanceTimersByTime(500);
            mockPlanet.ServerInterface.likeProject.mock.calls[0][2]({ success: false });
            expect(mockPlanet.ProjectStorage.like).toHaveBeenLastCalledWith("test-id-1", false);
            expect(mockPlanet.GlobalPlanet.pendingLikes.size).toBe(0);
        });

        it("should call likeProject after 500ms delay", () => {
            card.like();
            jest.advanceTimersByTime(500);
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
            jest.advanceTimersByTime(500);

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
            jest.advanceTimersByTime(500);

            expect(document.getElementById("global-project-likes-test-id-1").textContent).toBe("5");
            expect(mockPlanet.ProjectStorage.like).toHaveBeenLastCalledWith("test-id-1", false);
            expect(
                document
                    .getElementById("global-project-like-test-id-1")
                    .getAttribute("data-tooltip")
            ).toBe("Like project");
        });

        it("should unlike when project is already liked", () => {
            mockPlanet.ProjectStorage.isLiked.mockReturnValue(true);
            card.like();
            jest.advanceTimersByTime(500);
            expect(mockPlanet.ServerInterface.likeProject).toHaveBeenCalledWith(
                "test-id-1",
                false,
                expect.any(Function)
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

        it("should update the like tooltip when the state changes", () => {
            const button = document.getElementById("global-project-like-test-id-1");
            card.setLike(true);
            expect(button.getAttribute("data-tooltip")).toBe("Unlike project");
            expect(global.jQuery).toHaveBeenLastCalledWith(button);
            card.setLike(false);
            expect(button.getAttribute("data-tooltip")).toBe("Like project");
        });
    });

    describe("unpublish", () => {
        beforeEach(() => {
            document.body.innerHTML = `
                <div id="global-projects"></div>
                <div id="unpublisher-title"></div>
                <button id="unpublisher-button"></button>
            `;
            mockPlanet.GlobalPlanet.searchMode = "USER_PROJECTS";
            mockPlanet.GlobalPlanet.refreshProjects = jest.fn();
            mockPlanet.LocalPlanet = {
                ProjectTable: {
                    local1: {
                        PublishedData: {
                            repoName: "test-id-1",
                            ProjectDescription: "Description",
                            ProjectTags: []
                        },
                        GitRepoData: {
                            repoName: "test-id-1",
                            hashedKey: "key"
                        }
                    }
                },
                updateProjects: jest.fn()
            };
            mockPlanet.ProjectStorage.addPublishedData = jest.fn().mockResolvedValue();
            mockPlanet.ProjectStorage.addGitRepoData = jest.fn().mockResolvedValue();
            mockPlanet.ServerInterface.ownsRepo = jest.fn().mockReturnValue(true);
            mockPlanet.ServerInterface.toggleProjectVisibility = jest.fn();
        });

        it("shows the unpublish button on My Projects cards owned by this browser", () => {
            card.init("test-id-1");
            card.render();

            const button = document.getElementById("global-project-unpublish-test-id-1");
            expect(button.style.display).toBe("");
            expect(button.dataset.tooltip).toBe("Unpublish project");
            expect(button.tagName).toBe("BUTTON");
            expect(button.type).toBe("button");
            expect(button.getAttribute("aria-label")).toBe("Unpublish project");
            expect(button.querySelector("i").textContent).toBe("cloud_off");
        });

        it("keeps the confirmation modal outside the tab containers", () => {
            const html = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
            const page = new DOMParser().parseFromString(html, "text/html");
            const modal = page.getElementById("unpublisher");

            expect(modal).not.toBeNull();
            expect(modal.closest("#local, #global")).toBeNull();
        });

        it("hides the unpublish button outside My Projects", () => {
            mockPlanet.GlobalPlanet.searchMode = "ALL_PROJECTS";
            card.init("test-id-1");
            card.render();

            const button = document.getElementById("global-project-unpublish-test-id-1");
            expect(button.style.display).toBe("none");
        });

        function confirmUnpublish(result) {
            card.init("test-id-1");
            card.unpublish();
            document.getElementById("unpublisher-button").click();
            return mockPlanet.ServerInterface.toggleProjectVisibility.mock.calls[0][2](result);
        }

        it("leaves publication state intact when the server rejects the request", async () => {
            const server = mockPlanet.ServerInterface;
            const cached = mockPlanet.GlobalPlanet.cache["test-id-1"];
            cached.visible = 1;
            await confirmUnpublish({ success: false });

            expect(cached.visible).toBe(1);
            expect(mockPlanet.ProjectStorage.addGitRepoData).not.toHaveBeenCalled();
            expect(mockPlanet.ProjectStorage.addPublishedData).not.toHaveBeenCalled();
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Could not unpublish project. Please try again.",
                true
            );
        });

        it.each(["local storage", "metadata cache"])(
            "attempts both saves and warns when %s fails",
            async failure => {
                const storage = mockPlanet.ProjectStorage;
                const result = { success: true, cacheCleared: true };
                if (failure === "local storage") {
                    storage.addPublishedData.mockRejectedValueOnce(new Error("Save failed"));
                } else {
                    result.cacheCleared = false;
                }

                const log = jest.spyOn(console, "error").mockImplementation(() => {});
                try {
                    await confirmUnpublish(result);
                } finally {
                    log.mockRestore();
                }

                expect(storage.addPublishedData).toHaveBeenCalledWith("local1", null);
                expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalledTimes(1);
                expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledTimes(1);
                expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                    "Project unpublished, but the change could not be saved on this device.",
                    true
                );
            }
        );

        it("preserves an unrelated Git repository when clearing publication state", async () => {
            mockPlanet.LocalPlanet.ProjectTable.local1.GitRepoData.repoName = "other-repo";
            await confirmUnpublish({ success: true });

            expect(mockPlanet.ProjectStorage.addGitRepoData).not.toHaveBeenCalled();
            expect(mockPlanet.ProjectStorage.addPublishedData).toHaveBeenCalledWith("local1", null);
        });

        it("unpublishes after confirmation and clears matching local publication state", async () => {
            const originalJQuery = global.jQuery;
            global.jQuery = jest.fn(() => ({ modal: jest.fn(), tooltip: jest.fn() }));

            try {
                card.init("test-id-1");
                card.render();
                document.getElementById("global-project-unpublish-test-id-1").click();
                expect(document.getElementById("unpublisher-title").textContent).toBe(
                    "Test Project"
                );
                document.getElementById("unpublisher-button").click();
                expect(mockPlanet.ServerInterface.toggleProjectVisibility).toHaveBeenCalledWith(
                    "test-id-1",
                    false,
                    expect.any(Function)
                );

                await mockPlanet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({
                    success: true
                });

                expect(mockPlanet.ProjectStorage.addGitRepoData).toHaveBeenCalledWith(
                    "local1",
                    "test-id-1",
                    "Description",
                    [],
                    "key"
                );
                expect(mockPlanet.ProjectStorage.addPublishedData).toHaveBeenCalledWith(
                    "local1",
                    null
                );
                expect(mockPlanet.LocalPlanet.updateProjects).toHaveBeenCalled();
                expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalled();
                expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                    "Project unpublished."
                );
            } finally {
                global.jQuery = originalJQuery;
            }
        });

        it("clears local publication state even if the card is cleaned up during the Git update", async () => {
            const originalJQuery = global.jQuery;
            global.jQuery = jest.fn(() => ({ modal: jest.fn(), tooltip: jest.fn() }));
            mockPlanet.ProjectStorage.addGitRepoData.mockImplementation(async () => {
                card.cleanup();
            });

            try {
                card.init("test-id-1");
                card.render();
                document.getElementById("global-project-unpublish-test-id-1").click();
                document.getElementById("unpublisher-button").click();
                await mockPlanet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({
                    success: true
                });

                expect(mockPlanet.ProjectStorage.addPublishedData).toHaveBeenCalledWith(
                    "local1",
                    null
                );
                expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                    "Project unpublished."
                );
            } finally {
                global.jQuery = originalJQuery;
            }
        });

        it.each(["deleted", "replaced", "republished"])(
            "skips clearing a project %s during the Git update",
            async change => {
                const projects = mockPlanet.LocalPlanet.ProjectTable;
                mockPlanet.ProjectStorage.addGitRepoData.mockImplementation(async () => {
                    if (change === "deleted") {
                        delete projects.local1;
                    } else if (change === "replaced") {
                        projects.local1 = { ...projects.local1 };
                    } else {
                        projects.local1.PublishedData = { ...projects.local1.PublishedData };
                    }
                });

                await card._clearLocalPublishedState(mockPlanet, "test-id-1");

                expect(mockPlanet.ProjectStorage.addGitRepoData).toHaveBeenCalledTimes(1);
                expect(mockPlanet.ProjectStorage.addPublishedData).not.toHaveBeenCalled();
            }
        );

        it.each([
            [false, 1],
            [true, 0]
        ])(
            "matches the server when republished during the request (visible=%s)",
            async (visible, cleared) => {
                card.init("test-id-1");
                card.unpublish();
                document.getElementById("unpublisher-button").click();
                const project = mockPlanet.LocalPlanet.ProjectTable.local1;
                project.PublishedData = { ...project.PublishedData };
                await mockPlanet.ServerInterface.toggleProjectVisibility.mock.calls[0][2]({
                    success: true,
                    visible
                });

                expect(mockPlanet.ProjectStorage.addPublishedData).toHaveBeenCalledTimes(cleared);
                expect(mockPlanet.SaveInterface.showToast.mock.calls).toEqual([
                    visible
                        ? ["Could not unpublish project. Please try again.", true]
                        : ["Project unpublished."]
                ]);
                expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalledTimes(1);
            }
        );

        it("skips a local copy deleted while another one is saved", async () => {
            const projects = mockPlanet.LocalPlanet.ProjectTable;
            projects.local2 = { PublishedData: { repoName: "test-id-1" } };
            mockPlanet.ProjectStorage.addGitRepoData.mockImplementation(async () => {
                delete projects.local2;
            });
            await confirmUnpublish({ success: true });

            expect(mockPlanet.ProjectStorage.addPublishedData.mock.calls).toEqual([
                ["local1", null]
            ]);
        });

        it("clears the other local copies when saving one of them fails", async () => {
            const projects = mockPlanet.LocalPlanet.ProjectTable;
            projects.local2 = {
                PublishedData: { ...projects.local1.PublishedData },
                GitRepoData: { ...projects.local1.GitRepoData }
            };
            mockPlanet.ProjectStorage.addGitRepoData.mockRejectedValueOnce(
                new Error("Save failed")
            );
            const log = jest.spyOn(console, "error").mockImplementation(() => {});
            try {
                await confirmUnpublish({ success: true });
            } finally {
                log.mockRestore();
            }

            expect(mockPlanet.ProjectStorage.addPublishedData).toHaveBeenCalledTimes(1);
            expect(mockPlanet.ProjectStorage.addPublishedData).toHaveBeenCalledWith("local2", null);
            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "Project unpublished, but the change could not be saved on this device.",
                true
            );
        });

        it("shows an error when the browser lacks the ownership key", () => {
            mockPlanet.ServerInterface.ownsRepo.mockReturnValue(false);
            card.init("test-id-1");
            card.render();
            const button = document.getElementById("global-project-unpublish-test-id-1");
            expect(button.style.display).toBe("none");
            card.unpublish();

            expect(mockPlanet.SaveInterface.showToast).toHaveBeenCalledWith(
                "You do not have permission to unpublish this project from this browser.",
                true
            );
            expect(mockPlanet.ServerInterface.toggleProjectVisibility).not.toHaveBeenCalled();
        });
    });
});
