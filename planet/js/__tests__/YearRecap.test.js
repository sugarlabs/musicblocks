global._ = text => text;

const { YearRecap } = require("../YearRecap");

const at = (month, day = 10, year = 2026) => new Date(year, month - 1, day, 12).getTime();
const id = time => `${time}123`;
const data = (...names) => JSON.stringify(names.map((name, i) => [i, name, 0, 0, []]));
const project = (time, blocks, extra = {}) => ({
    ProjectName: "Song",
    ProjectData: blocks,
    DateLastModified: time,
    ...extra
});
const row = (repoName, extra = {}) => ({
    repoName,
    ProjectName: repoName,
    ProjectCreatedDate: at(5),
    ProjectLikes: 0,
    ProjectDownloads: 0,
    visible: 1,
    ...extra
});

const makeRecap = (projects = {}, details = {}) =>
    new YearRecap({
        GlobalPlanet: { remixPrefix: "Remix of" },
        ProjectStorage: {
            data: { Projects: projects },
            defaultProjectName: "My Project",
            getDefaultCreatorName: () => "Asha"
        },
        ServerInterface: {
            _getOwnedProjectList: () => Object.keys(details).map(name => [name, null]),
            // Like the real one: a row, or { __httpError, status }, or null when offline
            _get: async path => {
                const result = details[decodeURIComponent(path.split("/")[2].split("?")[0])];
                if (result?.success) return result.data;
                return result?.error === "ERROR_CONNECTION_FAILURE"
                    ? null
                    : { __httpError: true, status: 404 };
            },
            _normaliseProjectRow: data => data,
            getProjectDetails: (name, callback) => callback({ success: false }),
            getThumbnailUrl: name => `/thumbnail/${name}`
        }
    });
const none = { rows: [], complete: true };

describe("YearRecap", () => {
    it("counts only this year's projects and separates remixes", () => {
        const stats = makeRecap().summarise(
            {
                [id(at(3))]: project(at(4), data("start", "newnote", "pitch")),
                [id(at(3, 12))]: project(at(3, 12), data("forward", "right")),
                [id(at(7))]: project(at(7), data("forward"), { ProjectName: "Remix of X" }),
                [id(at(8))]: project(at(8), data("forward"), { RemixedFrom: { repoName: "y" } }),
                [id(at(12, 31, 2025))]: project(at(1), data("pitch")),
                [id(at(9))]: project(at(9), null)
            },
            none
        );
        expect(stats.made).toBe(3);
        expect(stats.remixed).toBe(2);
        // Remixes are on the chart too
        expect(stats.months).toEqual([0, 0, 2, 0, 0, 0, 1, 1, 1, 0, 0, 0]);
        expect(Object.fromEntries(stats.kinds)).toEqual({ music: 1, art: 1 });
    });

    it("skips only the untouched project that Music Blocks makes by itself", () => {
        const values = ["guitar", 1, 4, "sol", 4, 1, 4, "mi", 4, 1, 2, "sol", 4];
        const starter = values.map((value, i) => [
            i,
            [value === "guitar" ? "voicename" : "number", { value }],
            0,
            0,
            []
        ]);
        while (starter.length < 31) starter.push([starter.length, "newnote", 0, 0, []]);
        const tune = JSON.stringify(starter);
        const mine = { ProjectName: "My Project" };
        const projects = { [id(at(2))]: project(at(2), tune, mine) };
        expect(makeRecap().summarise(projects, none).made).toBe(0);

        // A new project counts, even while it still holds the starter tune.
        projects[id(at(12))] = project(at(12), tune, mine);
        const stats = makeRecap().summarise(projects, none);
        expect(stats.made).toBe(1);
        expect(stats.months[11]).toBe(1);

        // So does the first one after a change, even of the instrument alone.
        projects[id(at(2))].ProjectData = tune.replace("guitar", "piano");
        expect(makeRecap().summarise(projects, none).made).toBe(2);
    });

    it("finds a published project that has no saved key", async () => {
        const recap = makeRecap(
            { [id(at(4))]: project(at(4), data("pitch"), { GitRepoData: { repoName: "a" } }) },
            { a: { success: true, data: row("a", { ProjectLikes: 3 }) } }
        );
        recap.Planet.ServerInterface._getOwnedProjectList = () => [];
        expect(await recap.collect()).toMatchObject({ made: 1, shared: 1, likes: 3 });
    });

    it("counts a project as published when its local copy says so", async () => {
        const published = repoName => ({ PublishedData: { ProjectDescription: "", repoName } });
        const recap = makeRecap(
            {
                // Planet still answers "not visible"
                [id(at(2))]: project(at(2), data("pitch"), published("late")),
                // Planet has never heard of it
                [id(at(3))]: project(at(3), data("pitch"), published("gone")),
                // From the older Planet: known by its ID, with no name saved
                [id(at(4))]: project(at(4), data("pitch"), published(undefined)),
                // Saved to Planet, but never published
                [id(at(5))]: project(at(5), data("pitch"), {
                    PublishedData: null,
                    GitRepoData: { repoName: "draft" }
                })
            },
            {
                late: { success: true, data: row("late", { visible: 0, ProjectLikes: 4 }) },
                [id(at(4))]: { success: true, data: row("old", { ProjectLikes: 6 }) },
                draft: { success: true, data: row("draft", { visible: 0 }) }
            }
        );
        recap.Planet.ServerInterface._getOwnedProjectList = () => [];
        expect(await recap.collect()).toMatchObject({
            made: 4,
            shared: 3,
            likes: 10,
            planetComplete: true
        });
    });

    it("always shows the published and liked numbers", () => {
        const recap = makeRecap();
        const stats = recap.summarise({ [id(at(3))]: project(at(3), data("pitch")) }, none);
        const card = recap.buildCards(stats).find(({ dataset }) => dataset.scene === "planet");
        expect(card.querySelector("h2").getAttribute("aria-label")).toBe(
            "You published 0 projects and got 0 likes"
        );
        expect(card.textContent).toContain("Nothing was published from localhost");
    });

    it("shows a card for every published project, most liked first", () => {
        const recap = makeRecap();
        const rows = [
            row("a", { ProjectName: "Rain", ProjectLikes: 1 }),
            row("b", { ProjectName: "Moon", ProjectLikes: 9 }),
            row("c", { ProjectName: "Draft", visible: 0 })
        ];
        const card = recap._planetCard(recap.summarise({}, { rows, complete: true }));
        const items = [...card.querySelectorAll(".recap-projects-list li")];
        expect(items.map(item => item.textContent)).toEqual(["Moon9", "Rain1"]);
    });

    it("explains why nothing counts as published", () => {
        const recap = makeRecap();
        const rows = [
            row("a", { ProjectName: "Draft", visible: 0 }),
            row("b", { ProjectName: "Old", ProjectCreatedDate: at(5, 1, 2025) })
        ];
        const text = recap._planetCard(recap.summarise({}, { rows, complete: true })).textContent;
        expect(text).toContain("not published yet: Draft.");
        expect(text).toContain("You published 1 project in an earlier year.");
    });

    it("reads server dates in seconds, milliseconds and SQLite format", () => {
        const recap = makeRecap();
        const time = Date.UTC(2026, 11, 5, 10);
        expect(recap._parseServerDate(time / 1000)).toBe(time);
        expect(recap._parseServerDate(String(time))).toBe(time);
        expect(recap._parseServerDate("2026-12-05 10:00:00")).toBe(time);
        expect(recap._parseServerDate(null)).toBeNaN();
    });

    it("dates an imported backup by when it was last changed", () => {
        const projects = { [id(at(6))]: project(at(6, 1, 2024), data("pitch")) };
        expect(makeRecap().summarise(projects, none).made).toBe(0);
    });

    it("counts a linked project once and reads live likes", async () => {
        const recap = makeRecap(
            {
                [id(at(4))]: project(at(4), data("repeat", "repeat"), {
                    GitRepoData: { repoName: "a" }
                })
            },
            {
                a: { success: true, data: row("a", { ProjectLikes: 5, ProjectDownloads: 2 }) },
                b: { success: true, data: row("b", { ProjectLikes: 7, visible: 0 }) },
                old: {
                    success: true,
                    data: row("old", {
                        ProjectLikes: 90,
                        ProjectCreatedDate: "2025-05-01 10:00:00"
                    })
                },
                gone: { success: false, error: "PROJECT_NOT_FOUND" }
            }
        );
        const stats = await recap.collect();
        expect(stats).toMatchObject({
            made: 2,
            shared: 1,
            likes: 5,
            downloads: 2,
            planetComplete: true
        });
        expect(stats.publishedList).toEqual([{ name: "a", likes: 5, image: null }]);
    });

    it("reports when Planet could not be reached", async () => {
        const recap = makeRecap({}, { a: { success: false, error: "ERROR_CONNECTION_FAILURE" } });
        const stats = await recap.collect();
        expect(stats.planetComplete).toBe(false);
        expect(recap.buildCards(stats)[0].textContent).toContain("did not load");
    });

    it("shows project names as text, never as HTML", () => {
        const recap = makeRecap();
        const stats = recap.summarise(
            {},
            { rows: [row("a", { ProjectName: "<img id='x'>", ProjectLikes: 1 })], complete: true }
        );
        const cards = recap.buildCards(stats);
        expect(cards.some(card => card.querySelector("#x"))).toBe(false);
        expect(cards.some(card => card.textContent.includes("<img id='x'>"))).toBe(true);
    });

    it("dresses the cat by how many projects were made", () => {
        const gear = made => makeRecap()._catLevel(made).gear;
        expect(gear(1)).toEqual([]);
        expect(gear(4)).toEqual([]);
        expect(gear(5)).toEqual(["chain"]);
        expect(gear(14)).toEqual(["chain"]);
        expect(gear(15)).toEqual(["chain", "glasses"]);
    });

    it("reads a big number out as one sentence", () => {
        const recap = makeRecap();
        const stats = recap.summarise({ [id(at(3))]: project(at(3), data("pitch")) }, none);
        const heading = recap._projectsCard(stats).querySelector("h2");
        expect(heading.getAttribute("aria-label")).toBe("You made 1 project");
        expect(heading.querySelector("b").textContent).toBe("1");
    });

    it("names a busiest month only when there is one", () => {
        const recap = makeRecap();
        const months = (...list) => list.concat(new Array(12 - list.length).fill(0));
        expect(recap._monthsCard({ months: months(1, 3) }).textContent).toContain("was your month");
        expect(recap._monthsCard({ months: months(3, 3) }).textContent).toContain("month by month");
    });

    it("ends with the dance", () => {
        const recap = makeRecap();
        const stats = recap.summarise({ [id(at(3))]: project(at(3), data("pitch")) }, none);
        expect(recap.buildCards(stats).at(-1).dataset.scene).toBe("finale");
    });

    it("shows one banner, and none from 16 January 2027", () => {
        document.body.innerHTML = '<div class="section"><h3 id="localtitle"></h3></div>';
        const recap = makeRecap();
        recap.init(new Date(2027, 0, 16).getTime());
        expect(document.getElementById("recap-banner")).toBeNull();
        recap.init(new Date(2027, 0, 15, 23, 59).getTime());
        recap.init(new Date(2027, 0, 15, 23, 59).getTime());
        expect(document.querySelectorAll(".recap-banner")).toHaveLength(1);
    });

    describe("the story", () => {
        const tick = () => new Promise(resolve => setTimeout(resolve, 0));
        const scene = () => document.querySelector("dialog").dataset.scene;
        const press = label =>
            [...document.querySelectorAll("dialog button")]
                .find(button => [button.textContent, button.ariaLabel].includes(label))
                .click();
        let recap;
        let song;
        let cat;

        beforeEach(() => {
            document.body.innerHTML = '<div class="section"><h3 id="localtitle"></h3></div>';
            localStorage.clear();
            HTMLDialogElement.prototype.showModal = jest.fn();
            HTMLDialogElement.prototype.close = function () {
                this.dispatchEvent(new Event("close"));
            };
            window.matchMedia = jest.fn(() => ({ matches: false }));
            window.AudioContext = jest.fn(() => ({ resume: jest.fn(), close: jest.fn() }));

            song = { start: jest.fn(), stop: jest.fn(), playPop: jest.fn(), setMuted: jest.fn() };
            song.popBeat = () => 7;
            global.RecapSong = jest.fn(() => song);
            cat = { start: jest.fn(), stop: jest.fn(), pose: jest.fn(), wear: jest.fn() };
            cat.dispose = jest.fn();
            cat.snapshot = jest.fn(() => document.createElement("canvas"));
            global.RecapCat = jest.fn(canvas => Object.assign(cat, { canvas }));

            const drawing = new Proxy(
                {
                    measureText: text => ({ width: text.length * 90 }),
                    createLinearGradient: () => ({ addColorStop: jest.fn() }),
                    createRadialGradient: () => ({ addColorStop: jest.fn() })
                },
                { get: (target, key) => target[key] ?? (target[key] = jest.fn()) }
            );
            jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(drawing);

            const projects = {};
            for (const month of [1, 2, 2, 3, 4, 5]) {
                const time = at(month, 1 + Object.keys(projects).length);
                projects[id(time)] = project(time, data("pitch", "newnote"));
            }
            recap = makeRecap(projects, {
                a: { success: true, data: row("a", { ProjectLikes: 2, hasThumbnail: 1 }) }
            });
            recap.init(at(12));
        });

        afterEach(() => {
            delete global.RecapSong;
            delete global.RecapCat;
        });

        const openStory = async () => {
            document.getElementById("recap-banner").click();
            await tick();
            await tick();
        };

        it("goes through every card and closes after the last", async () => {
            await openStory();
            const seen = [scene()];
            while (scene() !== "finale") {
                press("Next");
                seen.push(scene());
            }
            expect(seen).toEqual([
                "cover",
                "projects",
                "months",
                "kinds",
                "planet",
                "reveal",
                "share",
                "finale"
            ]);
            press("Done");
            expect(document.querySelector("dialog")).toBeNull();
            expect(cat.dispose).toHaveBeenCalled();
            expect(song.stop).toHaveBeenCalled();
        });

        it("keeps the outfit a surprise until its card, and wears it for the dance", async () => {
            await openStory();
            press("Next");
            expect(cat.wear).toHaveBeenLastCalledWith([], false);
            while (scene() !== "reveal") press("Next");
            expect(cat.wear).toHaveBeenLastCalledWith(["chain"], true);
            while (scene() !== "finale") press("Next");
            expect(cat.wear).toHaveBeenLastCalledWith(["chain"], false);
            expect(song.playPop).toHaveBeenLastCalledWith(true);
            expect(global.RecapCat.mock.calls[0][1].songBeat()).toBe(7);
            press("Back");
            expect(song.playPop).toHaveBeenLastCalledWith(false);
        });

        it("moves with the arrow keys and with taps", async () => {
            await openStory();
            const dialog = document.querySelector("dialog");
            const key = name => dialog.dispatchEvent(new KeyboardEvent("keydown", { key: name }));
            key("ArrowRight");
            expect(scene()).toBe("projects");
            key("ArrowLeft");
            expect(scene()).toBe("cover");
            const tap = clientX =>
                recap.stage.dispatchEvent(new MouseEvent("click", { clientX, bubbles: true }));
            tap(window.innerWidth * 0.8);
            expect(scene()).toBe("projects");
            tap(5);
            expect(scene()).toBe("cover");
        });

        it("remembers that the music was turned off", async () => {
            await openStory();
            press("Turn music off");
            expect(song.setMuted).toHaveBeenCalledWith(true);
            expect(localStorage.getItem("recapMuted")).toBe("1");
            press("Close");
            await openStory();
            expect(global.RecapSong).toHaveBeenLastCalledWith(expect.anything(), true);
        });

        it("draws the picture and saves it", async () => {
            await openStory();
            while (scene() !== "share") press("Next");
            await tick();
            const holder = document.querySelector(".recap-collectible");
            const picture = holder.querySelector("canvas");
            expect(picture.getAttribute("aria-label")).toBe(
                "My 2026 in Music Blocks. Cool cat. Projects: 7. Published: 1. Likes: 2"
            );
            expect(cat.stop).toHaveBeenCalled();

            holder.dispatchEvent(new MouseEvent("pointermove", { clientX: 5, clientY: 5 }));
            expect(holder.getAttribute("style")).toContain("--tilt-x");
            holder.dispatchEvent(new MouseEvent("pointerleave"));
            expect(holder.hasAttribute("style")).toBe(false);

            URL.createObjectURL = jest.fn(() => "blob:x");
            URL.revokeObjectURL = jest.fn();
            const click = jest
                .spyOn(HTMLAnchorElement.prototype, "click")
                .mockImplementation(() => {});
            picture.toBlob = callback => callback(new Blob(["x"]));
            press("Save as picture");
            expect(click.mock.instances[0].download).toBe("music-blocks-recap-2026.png");
        });

        it("shows the flat logo and hides the sound button when those are unavailable", async () => {
            jest.spyOn(console, "warn").mockImplementation(() => {});
            global.RecapCat = jest.fn(() => {
                throw new Error("no WebGL");
            });
            global.RecapSong = jest.fn(() => {
                throw new Error("no audio");
            });
            await openStory();
            expect(document.querySelector(".recap-flat-cat")).not.toBeNull();
            expect(document.querySelector(".recap-sound").hidden).toBe(true);
            press("Next");
            expect(scene()).toBe("projects");
        });

        it("loads the cat and the song only when the recap is opened", async () => {
            delete global.RecapCat;
            delete global.RecapSong;
            const loaded = [];
            jest.spyOn(recap, "_loadScript").mockImplementation(async src => {
                loaded.push(src.split("?")[0]);
                if (src.includes("RecapCat")) {
                    global.RecapCat = jest.fn(canvas => Object.assign(cat, { canvas }));
                }
                if (src.includes("RecapSong")) global.RecapSong = jest.fn(() => song);
            });
            await openStory();
            expect(loaded.sort()).toEqual([
                "js/RecapCat.js",
                "js/RecapSong.js",
                "libs/three.min.js"
            ]);
        });

        it("tells someone without projects what to do", async () => {
            recap.Planet.ProjectStorage.data.Projects = {};
            recap.Planet.ServerInterface._getOwnedProjectList = () => [];
            await openStory();
            expect(scene()).toBe("empty");
            expect(document.querySelector("dialog").textContent).toContain("Make one");
        });
    });

    it("names each kind of maker", () => {
        const recap = makeRecap();
        const type = (made, remixed, ...kinds) =>
            recap._makerType({ made, remixed, kinds: kinds.map(kind => [kind, 1]) })?.[0];
        expect(type(0, 0)).toBeUndefined();
        expect(type(1, 2)).toBe("The Remixer");
        expect(type(3, 0, "music", "art", "logic")).toBe("The Explorer");
        expect(type(1, 0, "music")).toBe("The Composer");
        expect(type(1, 0, "art")).toBe("The Turtle Artist");
        expect(type(1, 0, "interactive")).toBe("The Game Maker");
        expect(type(1, 0, "logic")).toBe("The Pattern Builder");
        expect(type(1, 0)).toBe("The Builder");
    });

    it("counts a year of remixes alone", () => {
        const recap = makeRecap();
        const time = at(6);
        const projects = { [id(time)]: project(time, data("pitch"), { RemixedFrom: {} }) };
        const card = recap._projectsCard(recap.summarise(projects, none));
        expect(card.querySelector("h2").getAttribute("aria-label")).toBe("You remixed 1 project");
    });

    it("falls back to the last known numbers when Planet is silent", async () => {
        const recap = makeRecap({}, { a: { success: false, error: "ERROR_CONNECTION_FAILURE" } });
        recap.Planet.ServerInterface.getProjectDetails = (name, callback) =>
            callback({ success: true, data: row("a", { ProjectLikes: 8 }) });
        expect(await recap.collect()).toMatchObject({ likes: 8, planetComplete: false });
    });

    it("copes with project data it cannot read", () => {
        const recap = makeRecap();
        expect(recap._readBlocks("{broken")).toEqual([]);
        expect(recap._readBlocks('{"not":"a list"}')).toEqual([]);
        expect(recap._readBlocks([[0, ["number", { value: 4 }]], null])).toEqual([["number", 4]]);
    });
});
