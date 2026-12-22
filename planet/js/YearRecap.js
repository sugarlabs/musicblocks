// Copyright (c) 2026 Music Blocks Contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   _, RecapCat, RecapSong
*/
/*
   exported

   YearRecap
*/

/**
 * YearRecap — a seasonal "your year in Music Blocks" story inside Planet.
 *
 * Everything is worked out in the browser from the projects saved here and,
 * for published projects, from live Planet numbers. Nothing is uploaded.
 *
 * To remove the feature, delete these files, then the lines that mention
 * YearRecap in planet/index.html and planet/js/Planet.js:
 *   planet/js/YearRecap.js, planet/js/RecapCat.js, planet/js/RecapSong.js,
 *   planet/css/yearRecap.css, planet/js/__tests__/YearRecap.test.js, planet/libs/three.min.js,
 *   planet/fonts/unbounded-900.woff2, planet/fonts/unbounded-OFL.txt
 */

const RECAP_YEAR = 2026;
// The banner hides itself from this moment on (local time): 16 January 2027.
const RECAP_ENDS = new Date(2027, 0, 16).getTime();
// How long to wait for Planet before showing the recap without its numbers.
const RECAP_PLANET_WAIT = 8000;
// Change this with the files, so that browsers do not reuse an old copy of them.
const RECAP_VERSION = 2;

// What the cat wears, by number of projects made this year (remixes not included).
const RECAP_CHAIN_AT = 5;
const RECAP_GLASSES_AT = 15;

// The look of each card: background colours, and where the cat stands.
// wide and tall are [x, y, size] for landscape and portrait screens, from -1 to 1.
const RECAP_SCENES = {
    cover: {
        colors: ["#64a6f9", "#1f3fd6"],
        cat: { wide: [0, -0.34, 1], tall: [0, -0.3, 0.82], arms: "wave", color: "#9fd0ff" },
        seat: "#ffb900"
    },
    empty: {
        colors: ["#64a6f9", "#1f3fd6"],
        cat: { wide: [0, -0.3, 0.8], tall: [0, -0.3, 0.7], arms: "wave", color: "#9fd0ff" },
        seat: "#ffb900"
    },
    projects: {
        colors: ["#ff9a3d", "#d43a00"],
        cat: { wide: [0.45, -0.16, 1], tall: [0, -0.5, 0.64], arms: "cheer", color: "#ffd23d" },
        seat: "#3edcdd"
    },
    months: {
        colors: ["#21b8a6", "#035a63"],
        cat: { wide: [0.5, -0.16, 0.95], tall: [0, -0.6, 0.5], arms: "rest", color: "#7cffe6" },
        seat: "#ff6ea1"
    },
    kinds: {
        colors: ["#a45cff", "#4a12b8"],
        cat: { wide: [0.5, -0.16, 0.95], tall: [0, -0.52, 0.6], arms: "wave", color: "#ff9df2" },
        seat: "#7cd622"
    },
    planet: {
        colors: ["#ff6ea1", "#bd0f56"],
        cat: { wide: [0.5, -0.16, 0.95], tall: [0, -0.6, 0.46], arms: "cheer", color: "#ffc2dc" },
        seat: "#ffb900"
    },
    reveal: {
        colors: ["#4b43b8", "#0d0a2e"],
        cat: { wide: [0, -0.26, 0.86], tall: [0, -0.26, 0.76], arms: "rest", color: "#ffcf5c" },
        seat: "#ffb900"
    },
    share: { colors: ["#64a6f9", "#1f3fd6"], cat: null, seat: "#ffb900" },
    finale: {
        colors: ["#2fc4c0", "#3a1fb0"],
        cat: { wide: [0, -0.26, 0.86], tall: [0, -0.26, 0.76], arms: "dance", color: "#ff9df2" },
        seat: "#ff6ea1"
    }
};

// Blocks that say what a project is about. The weight balances the kinds: every
// note already adds two music blocks, while one mouse block makes a project interactive.
const RECAP_KINDS = {
    music: {
        weight: 1,
        color: "#7CD622",
        blocks:
            "newnote note rest2 tie swing newswing2 rhythmicdot2 skipnotes multiplybeatfactor " +
            "pitch steppitch hertz pitchnumber scaledegree2 nthmodalpitch playdrum playnoise " +
            "mapdrum setdrum playeffect setkey2 interval semitoneinterval chordinterval arpeggio " +
            "definemode settransposition setscalartransposition invert1 meter setbpm3 " +
            "setmasterbpm2 pickup everybeatdo everybeatdonew onbeatdo offbeatdo settimbre " +
            "vibrato chorus phaser tremolo dis harmonic2 setsynthvolume setnotevolume " +
            "crescendo articulation setpanning staccatofactor slurfactor glide"
    },
    art: {
        weight: 1,
        color: "#92A9FF",
        blocks:
            "forward back left right setxy setheading arc bezier scrollxy clear wrap penup " +
            "pendown setpensize setcolor sethue setshade setgrey settranslucency fill " +
            "beginfill endfill hollowline background fillscreen setfont"
    },
    interactive: {
        weight: 4,
        color: "#FF6EA1",
        blocks:
            "mousex mousey mousebutton keyboard input inputvalue loudness pitchness getcolorpixel " +
            "myclick mycursorover mycursorout mycursordown mycursorup camera video"
    },
    logic: {
        weight: 2,
        color: "#FFB900",
        blocks:
            "repeat forever if ifthenelse while until waitFor switch case break storein " +
            "storein2 storebox1 storebox2 increment incrementOne decrementOne nameddo " +
            "nameddoArg dispatch listen push pop setHeapEntry setDict"
    }
};

class YearRecap {
    constructor(Planet) {
        this.Planet = Planet;
        this.dialog = null;
        this.cat = null;
        this.song = null;
        this.cards = [];
        this.index = 0;

        this.kindOf = new Map();
        for (const [kind, { blocks }] of Object.entries(RECAP_KINDS)) {
            for (const name of blocks.split(" ")) this.kindOf.set(name, kind);
        }

        this.kindLabels = {
            music: _("Music"),
            art: _("Art"),
            interactive: _("Interactive"),
            logic: _("Logic")
        };
    }

    // ── Set up ─────────────────────────────────────────────────────────────

    init(now = Date.now()) {
        if (now >= RECAP_ENDS || document.getElementById("recap-banner")) return;

        const title = document.getElementById("localtitle");
        const section = title && title.closest(".section");
        if (!section) return;

        const banner = this._el("button", "recap-banner");
        banner.id = "recap-banner";
        banner.type = "button";
        banner.append(
            this._el(
                "strong",
                "",
                this._fill(_("Your {year} recap is here"), { year: RECAP_YEAR })
            ),
            this._el("span", "", _("See what you made this year"))
        );
        banner.addEventListener("click", () => this.open());

        const wrapper = this._el("div", "container");
        wrapper.appendChild(banner);
        section.after(wrapper);
    }

    // ── Collecting the numbers ─────────────────────────────────────────────

    _inYear(time) {
        return Number.isFinite(time) && new Date(time).getFullYear() === RECAP_YEAR;
    }

    /**
     * When a project was made: the earliest date we have for it. Its ID starts with
     * the time it was created; an imported backup gets a new ID but keeps its older
     * modified date, and Planet knows when the project was first saved there.
     */
    _createdAt(id, project, row) {
        const dates = [
            /^\d{13}/.test(id) ? Number(id.slice(0, 13)) : NaN,
            Number(project.DateLastModified) || NaN,
            row ? this._parseServerDate(row.ProjectCreatedDate) : NaN
        ].filter(Number.isFinite);
        return dates.length > 0 ? Math.min(...dates) : NaN;
    }

    /** Accepts seconds, milliseconds, ISO strings and SQLite's "YYYY-MM-DD HH:MM:SS" (UTC). */
    _parseServerDate(value) {
        if (/^\d+(\.\d+)?$/.test(String(value))) {
            const number = Number(value);
            return number < 1e11 ? number * 1000 : number;
        }
        if (typeof value !== "string") return NaN;
        const sqlite = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value);
        return Date.parse(sqlite ? value.replace(" ", "T") + "Z" : value);
    }

    /** Returns [[blockName, value], ...] for saved project data. */
    _readBlocks(data) {
        let blocks = data;
        if (typeof data === "string") {
            try {
                blocks = JSON.parse(data);
            } catch (e) {
                return [];
            }
        }
        if (!Array.isArray(blocks)) return [];
        return blocks
            .filter(block => Array.isArray(block))
            .map(block =>
                Array.isArray(block[1]) ? [block[1][0], block[1][1]?.value] : [block[1], undefined]
            )
            .filter(([name]) => typeof name === "string");
    }

    /** True when nothing was changed in the tune that a new project opens with. */
    _isUntouched(blocks) {
        const values = blocks
            .filter(([name]) => /^(number|solfege|voicename)$/.test(name))
            .map(([, value]) => value)
            .join(" ");
        return (
            blocks.length <= 1 ||
            (blocks.length === 31 && values === "guitar 1 4 sol 4 1 4 mi 4 1 2 sol 4") ||
            (blocks.length === 40 && values === "guitar 1 2 do 4 1 4 mi 4 1 4 sol 4 1 1 do 5")
        );
    }

    _kindOfProject(blocks) {
        const scores = {};
        for (const [name] of blocks) {
            const kind = this.kindOf.get(name);
            if (kind) scores[kind] = (scores[kind] || 0) + RECAP_KINDS[kind].weight;
        }
        const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
        return ranked.length > 0 ? ranked[0][0] : null;
    }

    /** The name a local project has on Planet, if it was ever put there. */
    _planetName(id, project) {
        return (
            project.PublishedData?.repoName ||
            project.GitRepoData?.repoName ||
            // Projects published on the older Planet are known by their ID.
            (project.PublishedData ? id : null)
        );
    }

    /**
     * Asks Planet for the likes of every project that was put there from this browser:
     * the local projects that say so, and those whose local copy has been deleted.
     */
    async _fetchOwned() {
        const server = this.Planet.ServerInterface;
        const projects = Object.entries(this.Planet.ProjectStorage.data.Projects || {});
        const names = [
            ...new Set([
                ...projects.map(([id, project]) => this._planetName(id, project)).filter(Boolean),
                ...server._getOwnedProjectList().map(([repoName]) => repoName)
            ])
        ];
        const rows = [];
        let answered = 0;

        const fetchOne = async repoName => {
            // The extra parameter keeps the browser from reusing an answer that it
            // stored before the project was published or liked.
            const path = `/project/${encodeURIComponent(repoName)}?recap=${Date.now()}`;
            const row = await server._get(path, true);
            if (row && !row.__httpError && !row.error) {
                rows.push({ ...server._normaliseProjectRow(row), repoName });
                answered++;
            } else if (row?.status === 404) {
                answered++; // deleted from Planet, which is not a failure
            } else {
                // Planet did not answer, so use the numbers it gave last time.
                const old = await new Promise(resolve => {
                    server.getProjectDetails(repoName, resolve);
                });
                if (old.success) rows.push({ ...old.data, repoName });
            }
        };

        const queue = [...names];
        const worker = async () => {
            while (queue.length > 0) await fetchOne(queue.shift());
        };
        let timer;
        const timeout = new Promise(resolve => {
            timer = setTimeout(resolve, RECAP_PLANET_WAIT);
        });
        await Promise.race([Promise.all([worker(), worker(), worker(), worker()]), timeout]);
        clearTimeout(timer);

        return {
            rows: [...rows],
            complete: answered === names.length
        };
    }

    async collect() {
        const planet = await this._fetchOwned();
        return this.summarise(this.Planet.ProjectStorage.data.Projects || {}, planet);
    }

    /**
     * Turns raw projects into the numbers on the cards.
     * @param {Object} projects  ProjectStorage.data.Projects
     * @param {{rows: Array, complete: boolean}} planet  result of _fetchOwned()
     */
    summarise(projects, planet) {
        const rows = new Map(planet.rows.map(row => [row.repoName, row]));
        const linked = new Set();
        const remixPrefix = this.Planet.GlobalPlanet?.remixPrefix;
        const defaultName = this.Planet.ProjectStorage.defaultProjectName;
        const all = [];

        for (const [id, project] of Object.entries(projects)) {
            const repoName = this._planetName(id, project);
            if (repoName) linked.add(repoName);
            const row = rows.get(repoName);
            all.push({
                name: project.ProjectName || "",
                created: this._createdAt(id, project, row),
                blocks: this._readBlocks(project.ProjectData),
                image: project.ProjectImage || row?.ProjectImage || null,
                // Publishing leaves a note on the local project, and unpublishing removes it.
                published: Boolean(project.PublishedData) || Number(row?.visible) === 1,
                linked: Boolean(repoName),
                local: true,
                remix:
                    Boolean(project.RemixedFrom) ||
                    Boolean(remixPrefix && project.ProjectName?.includes(remixPrefix)),
                row
            });
        }
        // Projects on Planet whose local copy is gone still count.
        for (const row of planet.rows) {
            if (linked.has(row.repoName)) continue;
            const created = this._parseServerDate(row.ProjectCreatedDate);
            all.push({
                name: row.ProjectName || row.repoName,
                created: Number.isFinite(created)
                    ? created
                    : this._parseServerDate(row.ProjectLastUpdated),
                blocks: [],
                image: row.ProjectImage || null,
                published: Number(row.visible) === 1,
                linked: true,
                local: false,
                remix: false,
                row
            });
        }
        all.sort((a, b) => a.created - b.created);

        // Music Blocks makes the first project in a browser by itself. Unless something was
        // done with it, nobody "made" it. Every other project in the list counts.
        const first = all.find(project => project.local);
        const automatic =
            first &&
            !first.linked &&
            !first.published &&
            (!first.name || first.name === defaultName) &&
            this._isUntouched(first.blocks)
                ? first
                : null;

        for (const project of all) {
            project.counted =
                project === automatic
                    ? "no, made by Music Blocks"
                    : !this._inYear(project.created)
                      ? "no, not this year"
                      : project.remix
                        ? "remix"
                        : "made";
        }
        const made = all.filter(project => project.counted === "made");
        const remixed = all.filter(project => project.counted === "remix");

        const months = new Array(12).fill(0);
        for (const { created } of [...made, ...remixed]) months[new Date(created).getMonth()]++;

        const kinds = {};
        for (const project of made) {
            const kind = this._kindOfProject(project.blocks);
            if (kind) kinds[kind] = (kinds[kind] || 0) + 1;
        }

        // Planet keeps a total, not a date for each like. Counting only projects that
        // were put on Planet this year keeps these likes to this year too.
        const shared = all.filter(({ published, row, created }) => {
            const onPlanet = row ? this._parseServerDate(row.ProjectCreatedDate) : NaN;
            return published && this._inYear(Number.isFinite(onPlanet) ? onPlanet : created);
        });
        const sum = field =>
            shared.reduce((total, { row }) => total + (Number(row?.[field]) || 0), 0);
        const publishedList = shared
            .map(({ name, image, row }) => ({
                name: row?.ProjectName || name,
                likes: Number(row?.ProjectLikes) || 0,
                image:
                    row?.hasThumbnail === 1
                        ? this.Planet.ServerInterface.getThumbnailUrl(row.repoName)
                        : image
            }))
            .sort((a, b) => b.likes - a.likes);

        const stats = {
            made: made.length,
            remixed: remixed.length,
            months,
            kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]),
            shared: shared.length,
            likes: sum("ProjectLikes"),
            downloads: sum("ProjectDownloads"),
            publishedList,
            // These two explain a count of zero.
            publishedBefore: all.filter(({ published }) => published).length - shared.length,
            onlySaved: all
                .filter(({ linked, published }) => linked && !published)
                .map(({ name }) => name),
            planetComplete: planet.complete,
            // Every project and how it was counted, to check the recap against.
            list: all.map(({ name, created, counted, published, row }) => ({
                name,
                created: Number.isFinite(created) ? new Date(created).toLocaleString() : "unknown",
                counted,
                published,
                likes: row ? Number(row.ProjectLikes) || 0 : 0
            }))
        };
        stats.type = this._makerType(stats);
        stats.cat = this._catLevel(stats.made);
        return stats;
    }

    _makerType(stats) {
        if (stats.made + stats.remixed === 0) return null;
        if (stats.remixed > stats.made) {
            return [_("The Remixer"), _("You find a good idea and take it somewhere new.")];
        }
        if (stats.kinds.length >= 3) {
            return [_("The Explorer"), _("Music, art, code: you tried a bit of everything.")];
        }
        const types = {
            music: [_("The Composer"), _("Notes come first. Your projects are made to be heard.")],
            art: [
                _("The Turtle Artist"),
                _("You send the mouse out and it comes back with a picture.")
            ],
            interactive: [
                _("The Game Maker"),
                _("Your projects wait for someone to press something.")
            ],
            logic: [_("The Pattern Builder"), _("Why write it twice when a block can repeat it?")]
        };
        return stats.kinds.length > 0
            ? types[stats.kinds[0][0]]
            : [_("The Builder"), _("You kept making things, one block at a time.")];
    }

    /** Decides what the cat wears, and what is left to earn. */
    _catLevel(made) {
        if (made >= RECAP_GLASSES_AT) {
            return {
                gear: ["chain", "glasses"],
                name: _("Boss cat"),
                text: this._fill(_("{n} projects. The gold chain and the sunglasses are yours."), {
                    n: made
                })
            };
        }
        if (made >= RECAP_CHAIN_AT) {
            return {
                gear: ["chain"],
                name: _("Cool cat"),
                text: this._fill(
                    _("{n} projects earned the gold chain. The sunglasses come at {goal}."),
                    { n: made, goal: RECAP_GLASSES_AT }
                )
            };
        }
        return {
            gear: [],
            name: _("Curious cat"),
            text: this._fill(_("Just warming up. The gold chain comes at {goal} projects."), {
                goal: RECAP_CHAIN_AT
            })
        };
    }

    // ── Small helpers ──────────────────────────────────────────────────────

    _el(tag, className = "", text = "") {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== "") el.textContent = String(text);
        return el;
    }

    _fill(text, values) {
        return text.replace(/\{(\w+)\}/g, (match, key) =>
            key in values
                ? typeof values[key] === "number" && key !== "year"
                    ? values[key].toLocaleString()
                    : String(values[key])
                : match
        );
    }

    /** Picks the singular or plural sentence for n. */
    _count(n, one, many) {
        return this._fill(n === 1 ? one : many, { n });
    }

    _monthName(month, style = "long") {
        return new Date(RECAP_YEAR, month, 1).toLocaleString(undefined, { month: style });
    }

    // ── Cards ──────────────────────────────────────────────────────────────

    _card(name, ...content) {
        const card = this._el("section", `recap-card recap-${name}`);
        card.dataset.scene = name;
        card.append(...content.filter(Boolean));
        return card;
    }

    /** A heading whose number is set much larger than its words. */
    _bigNumber(n, text) {
        const heading = this._el("h2", "recap-number");
        // Screen readers get the plain sentence once, not each step of the count.
        heading.setAttribute("aria-label", text);
        const [before, after = ""] = text.split(n.toLocaleString());
        const number = this._el("b", "", n.toLocaleString());
        number.dataset.count = n;
        for (const part of [before, number, after]) {
            const node = typeof part === "string" ? this._el("span", "", part.trim()) : part;
            node.setAttribute("aria-hidden", "true");
            if (node.textContent) heading.appendChild(node);
        }
        return heading;
    }

    _coverCard() {
        const name = this.Planet.ProjectStorage.getDefaultCreatorName();
        const known = name && name !== "anonymous" && name !== _("anonymous");
        const title = this._el("h2", "recap-title");
        title.append(
            this._el(
                "span",
                "",
                known
                    ? this._fill(_("{name}, your year"), { name })
                    : _("Your year in Music Blocks")
            ),
            this._el("b", "", RECAP_YEAR)
        );
        this.coverNote = this._el("p", "", _("Looking through your projects…"));
        return this._card("cover", title, this.coverNote);
    }

    _emptyCard(stats) {
        return this._card(
            "empty",
            this._el("h2", "", this._fill(_("No {year} projects here yet"), { year: RECAP_YEAR })),
            this._el(
                "p",
                "",
                _("The recap reads the projects saved in this browser. Make one, then come back.")
            ),
            stats.planetComplete ? null : this._offlineNote()
        );
    }

    _projectsCard(stats) {
        const heading =
            stats.made > 0
                ? this._bigNumber(
                      stats.made,
                      this._count(stats.made, _("You made {n} project"), _("You made {n} projects"))
                  )
                : this._bigNumber(
                      stats.remixed,
                      this._count(
                          stats.remixed,
                          _("You remixed {n} project"),
                          _("You remixed {n} projects")
                      )
                  );
        const remixes =
            stats.made > 0 && stats.remixed > 0
                ? this._el(
                      "p",
                      "",
                      this._count(
                          stats.remixed,
                          _("Plus {n} remix of somebody else's idea."),
                          _("Plus {n} remixes of other people's ideas.")
                      )
                  )
                : null;
        return this._card("projects", heading, remixes);
    }

    _monthsCard(stats) {
        const most = Math.max(...stats.months);
        const busiest = this._monthName(stats.months.indexOf(most));
        const chart = this._el("div", "recap-bars");
        chart.setAttribute("aria-hidden", "true");
        stats.months.forEach((count, month) => {
            const column = this._el("div", count === most ? "recap-busiest" : "");
            const bar = this._el("i");
            bar.style.height = count > 0 ? `max(32px, ${(100 * count) / most}%)` : "4px";
            bar.style.animationDelay = `${month * 45}ms`;
            if (count > 0) bar.appendChild(this._el("b", "", count));
            const slot = this._el("div");
            slot.appendChild(bar);
            column.append(slot, this._el("span", "", this._monthName(month, "narrow")));
            chart.appendChild(column);
        });
        const tied = stats.months.filter(count => count === most).length > 1;
        const heading = tied
            ? this._fill(_("Your {year}, month by month"), { year: RECAP_YEAR })
            : this._fill(_("{month} was your month"), { month: busiest });
        const text = tied
            ? this._count(
                  most,
                  _("Your best months had {n} project each."),
                  _("Your best months had {n} projects each.")
              )
            : this._count(
                  most,
                  _("{n} project, more than any other month."),
                  _("{n} projects, more than any other month.")
              );
        return this._card("months", this._el("h2", "", heading), this._el("p", "", text), chart);
    }

    _kindsCard(stats) {
        const most = stats.kinds[0][1];
        const list = this._el("ul");
        stats.kinds.forEach(([kind, count], i) => {
            const item = this._el("li");
            item.style.backgroundColor = RECAP_KINDS[kind].color;
            item.style.width = `${50 + (50 * count) / most}%`;
            item.style.animationDelay = `${i * 110}ms`;
            item.append(
                this._el("span", "", this.kindLabels[kind]),
                this._el("b", "", count.toLocaleString())
            );
            list.appendChild(item);
        });
        return this._card(
            "kinds",
            this._el("h2", "", stats.type[0]),
            this._el("p", "", stats.type[1]),
            list
        );
    }

    /** Published projects and likes. Shown to everybody, so nobody wonders where they are. */
    _planetCard(stats) {
        const text = [
            this._count(
                stats.shared,
                _("You published {n} project"),
                _("You published {n} projects")
            ),
            this._count(stats.likes, _("and got {n} like"), _("and got {n} likes"))
        ].join(" ");
        const heading = this._el("h2", "recap-pair");
        heading.setAttribute("aria-label", text);
        for (const [n, label] of [
            [stats.shared, _("published")],
            [stats.likes, stats.likes === 1 ? _("like") : _("likes")]
        ]) {
            const pair = this._el("span");
            pair.setAttribute("aria-hidden", "true");
            const number = this._el("b", "", n.toLocaleString());
            number.dataset.count = n;
            pair.append(number, this._el("span", "", label));
            heading.appendChild(pair);
        }
        return this._card(
            "planet",
            heading,
            stats.shared > 0 ? this._publishedCards(stats) : null,
            ...this._planetText(stats).map(line => this._el("p", "", line)),
            stats.planetComplete ? null : this._offlineNote()
        );
    }

    /** One small card for each published project, most liked first. */
    _publishedCards(stats) {
        const list = this._el("ul", "recap-projects-list");
        list.tabIndex = 0; // so that a long list can be scrolled with the keyboard
        list.setAttribute("aria-label", _("Published projects"));
        for (const { name, likes, image } of stats.publishedList) {
            const item = this._el("li");
            const picture = this._el("img");
            const placeholder = "images/mbgraphic.png";
            picture.alt = "";
            picture.src = image || placeholder;
            picture.addEventListener("error", () => (picture.src = placeholder), { once: true });
            const count = this._el("span", "recap-likes", likes.toLocaleString());
            count.setAttribute("aria-label", this._count(likes, _("{n} like"), _("{n} likes")));
            item.append(picture, this._el("strong", "", name), count);
            list.appendChild(item);
        }
        return list;
    }

    /** What to say under the numbers. A zero always comes with its reason. */
    _planetText(stats) {
        if (stats.shared > 0) {
            return stats.likes === 0 ? [_("No likes yet. Share a link with a friend!")] : [];
        }
        const lines = [];
        if (stats.publishedBefore > 0) {
            lines.push(
                this._count(
                    stats.publishedBefore,
                    _("You published {n} project in an earlier year."),
                    _("You published {n} projects in earlier years.")
                )
            );
        }
        if (stats.onlySaved.length > 0) {
            lines.push(
                this._fill(_("Saved on Planet, but not published yet: {names}."), {
                    names: stats.onlySaved.slice(0, 3).join(", ")
                })
            );
        }
        lines.push(
            this._fill(
                _(
                    "Nothing was published from {address} in this browser this year. Projects published on another address are in the recap over there."
                ),
                { address: window.location.host }
            )
        );
        return lines;
    }

    _offlineNote() {
        return this._el(
            "p",
            "recap-note",
            _("Some Planet numbers did not load. Check your connection and open the recap again.")
        );
    }

    _revealCard(stats) {
        return this._card(
            "reveal",
            this._el("h2", "", stats.cat.name),
            this._el("p", "", stats.cat.text)
        );
    }

    _shareCard(stats) {
        const holder = this._el("div", "recap-collectible");
        const save = this._el("button", "recap-button", _("Save as picture"));
        save.type = "button";
        save.addEventListener("click", () => this.savePicture(holder.querySelector("canvas")));
        const card = this._card("share", holder, save);

        holder.addEventListener("pointermove", evt => {
            const box = holder.getBoundingClientRect();
            const x = (evt.clientX - box.left) / box.width;
            const y = (evt.clientY - box.top) / box.height;
            holder.style.setProperty("--tilt-x", `${(0.5 - y) * 14}deg`);
            holder.style.setProperty("--tilt-y", `${(x - 0.5) * 18}deg`);
            holder.style.setProperty("--shine", `${x * 100}%`);
        });
        holder.addEventListener("pointerleave", () => holder.removeAttribute("style"));

        // Drawn when the card is first shown, once the font and the cat are ready.
        card.recapShow = async () => {
            if (holder.firstChild) return;
            await this._fontReady();
            if (holder.firstChild) return;
            const picture = this.drawPicture(stats);
            picture.setAttribute("role", "img");
            picture.setAttribute(
                "aria-label",
                [
                    this._fill(_("My {year} in Music Blocks"), { year: RECAP_YEAR }),
                    stats.cat.name,
                    ...this._summaryRows(stats).map(([label, value]) => `${label}: ${value}`)
                ].join(". ")
            );
            holder.appendChild(picture);
        };
        return card;
    }

    _finaleCard() {
        const year = RECAP_YEAR + 1;
        return this._card(
            "finale",
            this._el("h2", "", this._fill(_("See you in {year}"), { year })),
            this._el("p", "", _("Thank you for everything you made. Time to dance!")),
            // Read out by screen readers, and shown where the 3D cat cannot hold it up.
            this._el("p", "recap-ribbon", this._fill(_("Happy New Year {year}"), { year }))
        );
    }

    /** The numbers on the picture. */
    _summaryRows(stats) {
        return [
            [_("Projects"), stats.made],
            [_("Published"), stats.shared],
            [_("Likes"), stats.likes]
        ];
    }

    buildCards(stats) {
        if (stats.made + stats.remixed === 0) return [this._emptyCard(stats)];
        return [
            this._coverCard(),
            this._projectsCard(stats),
            // One lonely bar says nothing.
            stats.months.filter(Boolean).length > 1 && this._monthsCard(stats),
            stats.kinds.length > 0 && this._kindsCard(stats),
            this._planetCard(stats),
            this._revealCard(stats),
            this._shareCard(stats),
            this._finaleCard()
        ].filter(Boolean);
    }

    // ── The story ──────────────────────────────────────────────────────────

    _loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = src;
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    _fontReady() {
        if (!document.fonts?.load) return Promise.resolve();
        return Promise.all([
            document.fonts.load("900 60px Unbounded"),
            document.fonts.load("bold 40px Roboto")
        ]).catch(() => {});
    }

    // ── Music ──────────────────────────────────────────────────────────────

    _isMuted() {
        try {
            return localStorage.getItem("recapMuted") === "1";
        } catch (e) {
            return false;
        }
    }

    _setMuted(muted) {
        try {
            localStorage.setItem("recapMuted", muted ? "1" : "0");
        } catch (e) {
            // Storage is off: the choice lasts until the recap closes.
        }
        this.song?.setMuted(muted);
        this._labelSound(muted);
    }

    _labelSound(muted) {
        this.sound.dataset.muted = muted ? "1" : "0";
        this.sound.textContent = muted ? "volume_off" : "volume_up";
        this.sound.setAttribute("aria-label", muted ? _("Turn music on") : _("Turn music off"));
    }

    /** The tune is an extra: the recap goes on without it if sound is unavailable. */
    async _startSong(dialog, context) {
        try {
            if (typeof RecapSong === "undefined")
                await this._loadScript(`js/RecapSong.js?v=${RECAP_VERSION}`);
            if (this.dialog !== dialog) {
                context.close();
                return;
            }
            this.song = new RecapSong(context, this.sound.dataset.muted === "1");
            this.song.start();
            if (this.dialog.dataset.scene === "finale") this.song.playPop(true);
        } catch (e) {
            console.warn("[YearRecap] Music unavailable:", e);
            this.sound.hidden = true;
        }
    }

    // ── Opening and moving on ──────────────────────────────────────────────

    /** Adds the 3D cat, or the flat logo where 3D does not work. */
    async _addCat(dialog, canvas) {
        try {
            if (typeof RecapCat === "undefined") {
                if (!window.THREE) await this._loadScript("libs/three.min.js");
                await this._loadScript(`js/RecapCat.js?v=${RECAP_VERSION}`);
            }
            if (this.dialog !== dialog) return;
            await this._fontReady();
            if (this.dialog !== dialog) return;
            this.cat = new RecapCat(canvas, {
                ribbon: [_("Happy New Year"), String(RECAP_YEAR + 1)],
                // Beats of the pop song, or null while there is no sound.
                songBeat: () => this.song?.popBeat() ?? null
            });
            dialog.dataset.cat = "3d";
            this._poseCat(true);
            canvas.classList.add("ready");
        } catch (e) {
            console.warn("[YearRecap] 3D cat unavailable:", e);
            this.cat = null;
            const flat = this._el("img", "recap-flat-cat");
            flat.src = "../images/logo.svg";
            flat.alt = "";
            canvas.replaceWith(flat);
        }
    }

    _poseCat(jump = false) {
        const card = this.cards[this.index];
        if (!this.cat || !card) return;
        const scene = RECAP_SCENES[card.dataset.scene];
        this.cat.canvas.classList.toggle("away", !scene.cat);
        if (!scene.cat) {
            // The last card holds a picture of the cat, so 3D can rest.
            this.cat.stop();
            return;
        }
        this.cat.start();
        this.cat.pose({ ...scene.cat, seat: scene.seat }, jump);
        const reveal = card.dataset.scene === "reveal";
        const dressed = reveal || card.dataset.scene === "finale";
        // The outfit stays a surprise until its own card.
        this.cat.wear(dressed ? this.stats.cat.gear : [], reveal);
    }

    async open() {
        if (this.dialog) return;

        const dialog = this._el("dialog", "recap");
        dialog.setAttribute("aria-label", this._fill(_("Your {year} recap"), { year: RECAP_YEAR }));
        this.dialog = dialog;

        // Made right here in the click, or browsers would keep it silent.
        const Audio = window.AudioContext || window.webkitAudioContext;
        const context = Audio ? new Audio() : null;
        context?.resume();

        this.progress = this._el("div", "recap-progress");
        this.progress.setAttribute("aria-hidden", "true");
        this.stage = this._el("div", "recap-stage");
        this.stage.setAttribute("aria-live", "polite");
        const canvas = this._el("canvas", "recap-cat");
        canvas.setAttribute("aria-hidden", "true");

        const close = this._el("button", "recap-close", "×");
        close.type = "button";
        close.setAttribute("aria-label", _("Close"));
        close.addEventListener("click", () => dialog.close());

        this.sound = this._el("button", "recap-sound material-icons");
        this.sound.type = "button";
        this.sound.hidden = !context;
        this._labelSound(this._isMuted());
        this.sound.addEventListener("click", () =>
            this._setMuted(this.sound.dataset.muted !== "1")
        );

        this.back = this._el("button", "recap-button recap-back", _("Back"));
        this.next = this._el("button", "recap-button", _("Next"));
        this.back.type = this.next.type = "button";
        this.back.addEventListener("click", () => this.show(this.index - 1));
        this.next.addEventListener("click", () => this.show(this.index + 1));
        const controls = this._el("div", "recap-controls");
        controls.append(this.back, this.next);

        dialog.append(canvas, this.stage, this.progress, this.sound, close, controls);
        dialog.addEventListener("keydown", evt => {
            if (evt.key === "ArrowRight") this.show(this.index + 1);
            if (evt.key === "ArrowLeft") this.show(this.index - 1);
        });
        // As in a phone story: tap the left side to go back, anywhere else to go on.
        dialog.addEventListener("click", evt => {
            if (
                evt.target.closest(
                    "button, .recap-collectible, .recap-controls, .recap-projects-list"
                )
            )
                return;
            if (evt.clientX < window.innerWidth * 0.3) this.show(this.index - 1);
            else if (this.index < this.cards.length - 1) this.show(this.index + 1);
        });
        dialog.addEventListener("close", () => {
            this.cat?.dispose();
            this.cat = null;
            this.song?.stop();
            this.song = null;
            dialog.remove();
            this.dialog = null;
            document.getElementById("recap-banner")?.focus();
        });

        this.ready = false;
        this.cards = [this._coverCard()];
        this.show(0);
        document.body.appendChild(dialog);
        dialog.showModal();
        if (context) this._startSong(dialog, context);

        const [stats] = await Promise.all([this.collect(), this._addCat(dialog, canvas)]);
        if (this.dialog !== dialog) return; // closed while loading
        this.stats = stats;
        this.cards = this.buildCards(stats);
        this.coverNote.remove();
        this.progress.replaceChildren(...this.cards.map(() => this._el("i")));
        this.ready = true;
        this.show(0);
        this.next.focus();
    }

    /** Shows card i; going past the last card closes the recap. */
    show(i) {
        if (i < 0) return;
        if (i >= this.cards.length) {
            if (this.ready) this.dialog.close();
            return;
        }
        this.index = i;
        const card = this.cards[i];
        this.stage.replaceChildren(card);

        const { colors } = RECAP_SCENES[card.dataset.scene];
        this.dialog.dataset.scene = card.dataset.scene;
        this.dialog.style.setProperty("--recap-light", colors[0]);
        this.dialog.style.setProperty("--recap-deep", colors[1]);

        [...this.progress.children].forEach((bar, n) => bar.classList.toggle("done", n <= i));
        this.back.hidden = i === 0;
        this.next.hidden = !this.ready;
        this.next.textContent = i === this.cards.length - 1 ? _("Done") : _("Next");
        this.song?.playPop(card.dataset.scene === "finale");
        this._poseCat();
        for (const number of card.querySelectorAll("[data-count]")) this._countUp(number);
        card.recapShow?.();
    }

    _countUp(el) {
        if (!el || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        const goal = Number(el.dataset.count);
        const began = performance.now();
        const step = time => {
            const p = Math.min(1, Math.max(0, (time - began) / 900));
            el.textContent = Math.round(goal * (1 - (1 - p) ** 3)).toLocaleString();
            if (p < 1 && el.isConnected) requestAnimationFrame(step);
            else el.textContent = goal.toLocaleString();
        };
        requestAnimationFrame(step);
    }

    // ── Picture to share ───────────────────────────────────────────────────

    /** Draws the collectible card: 1080 x 1350, a size that Instagram shows in full. */
    drawPicture(stats) {
        const canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = 1350;
        const ctx = canvas.getContext("2d");
        const [light, deep] = {
            0: ["#7ff0dc", "#05707a"],
            1: ["#ffb35c", "#d43a00"],
            2: ["#8f7bff", "#2a0f8f"]
        }[stats.cat.gear.length];

        // Shrinks text until it fits, for long names and translations.
        const write = (text, x, y, size, maxWidth, family = "Unbounded", weight = 900) => {
            const font = px => `${weight} ${px}px ${family}, Roboto, sans-serif`;
            ctx.font = font(size);
            const width = ctx.measureText(text).width;
            if (width > maxWidth) ctx.font = font(Math.floor((size * maxWidth) / width));
            ctx.fillText(text, x, y);
        };

        const glow = ctx.createRadialGradient(540, 620, 60, 540, 620, 900);
        glow.addColorStop(0, light);
        glow.addColorStop(1, deep);
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 1080, 1350);

        // The year stands behind the cat.
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
        write(String(RECAP_YEAR), 540, 470, 330, 1000);

        if (this.cat) {
            const cat = this.cat;
            cat.wear(stats.cat.gear);
            const picture = cat.snapshot(1080, 1080, {
                wide: [0, -0.12, 0.98],
                tall: [0, -0.12, 0.98],
                arms: "wave",
                color: light,
                seat: "#ffb900"
            });
            ctx.drawImage(picture, 0, 70);
        }

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "left";
        write("Music Blocks", 64, 112, 38, 500);
        ctx.textAlign = "right";
        write(stats.type[0], 1016, 110, 36, 440, "Roboto", "bold");

        const fade = ctx.createLinearGradient(0, 900, 0, 1130);
        fade.addColorStop(0, `${deep}00`);
        fade.addColorStop(1, deep);
        ctx.fillStyle = fade;
        ctx.fillRect(0, 900, 1080, 450);

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "left";
        write(stats.cat.name, 64, 1130, 92, 952);
        this._summaryRows(stats).forEach(([label, value], i) => {
            const x = 64 + i * 325;
            write(value.toLocaleString(), x, 1240, 72, 290);
            write(label, x, 1292, 34, 290, "Roboto", "bold");
        });
        return canvas;
    }

    savePicture(picture) {
        picture?.toBlob(blob => {
            if (!blob) return;
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = `music-blocks-recap-${RECAP_YEAR}.png`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        }, "image/png");
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { YearRecap };
}
