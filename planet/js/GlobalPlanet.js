// Copyright (c) 2017 Euan Ong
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
_, GlobalTag, GlobalCard, jQuery, currentUserScrollPos:true,
   maxScrollPos:true, ProjectViewer
*/
/*
   exported

   GlobalPlanet
*/

class GlobalPlanet {
    constructor(Planet) {
        this.Planet = Planet;
        this.ProjectViewer = null;
        this.listenerRefs = [];

        this.offlineMessage = _(
            `Feature unavailable - cannot connect to server. Reload ${
                Planet.IsMusicBlocks ? "Music" : "Turtle"
            } Blocks to try again.`
        );

        this.noProjectsMessage = _("No results found.");
        this.tags = [];
        this.specialTags = null;
        this.defaultTag = false;
        this.defaultMainTags = [];
        this.searchMode = null;
        this.index = 0;
        this.page = 24;
        this.sortBy = null;
        this.cache = {};
        this.pendingLikes = new Set();
        this.loadCount = 0;
        this.cards = [];
        this.loadButtonShown = true;
        this._morePending = false;
        this.searching = false;
        this.searchString = "";
        this.oldSearchString = "";
        this._offline = false;
        this.isLoadingProjects = false;
        this._requestId = 0;
        this.remixPrefix = _("Remix of");
        this.searchDebounce = null;

        /** @type {IntersectionObserver|null} */
        this._scrollObserver = null;
    }

    initTagList() {
        const Planet = this.Planet;
        let t;

        for (let i = 0; i < this.specialTags.length; i++) {
            t = new GlobalTag(Planet);
            t.init(this.specialTags[i]);
            this.tags.push(t);

            if (this.specialTags[i].defaultTag === true) this.defaultTag = t;
        }

        // Planet.TagsManifest keys are now lowercase topic strings (e.g. "music").
        // Build GlobalTag instances from all topics returned by the backend.
        const keys = Object.keys(Planet.TagsManifest || {});
        for (let i = 0; i < keys.length; i++) {
            t = new GlobalTag(Planet);
            t.init({ id: keys[i] });
            this.tags.push(t);
        }

        this.sortBy = document.getElementById("sort-select").value;

        // No tag starts selected, so this selects the default tag and loads its projects once.
        this.refreshTagList();
    }

    selectSpecialTag(tag) {
        for (let i = 0; i < this.tags.length; i++) this.tags[i].unselect();

        tag.select();
        tag.func();
    }

    unselectSpecialTags() {
        for (let i = 0; i < this.tags.length; i++)
            if (this.tags[i].specialTag) this.tags[i].unselect();
    }

    refreshTagList() {
        const tagids = [];

        for (let i = 0; i < this.tags.length; i++)
            if (this.tags[i].specialTag === false && this.tags[i].selected === true)
                tagids.push(this.tags[i].id);

        if (tagids.length === 0) this.selectSpecialTag(this.defaultTag);
        else {
            this.unselectSpecialTags();
            this.searchTags(tagids);
        }
    }

    searchAllProjects() {
        this.searchMode = "ALL_PROJECTS";
        this.refreshProjects();
    }

    searchMyProjects() {
        this.searchMode = "USER_PROJECTS";
        this.refreshProjects();
    }

    searchTags(tagids) {
        this.searchMode = JSON.stringify(tagids);
        this.refreshProjects();
    }

    refreshProjects({ preserveCards = false } = {}) {
        const Planet = this.Planet;
        const requestId = ++this._requestId;
        this.hideBadgeError();
        const keepExisting = preserveCards && this.cards.length > 0;
        const hadMore = this.loadButtonShown || this._morePending;
        const reset = () => {
            this.index = 0;
            this._cleanupCards();
            document.getElementById("global-projects").replaceChildren();
        };
        if (!keepExisting) reset();
        this.showLoading();
        this.hideLoadMore(keepExisting && hadMore);

        const onPage = data => {
            if (requestId !== this._requestId) return;
            this._morePending = false;
            if (keepExisting) {
                if (!data.success) {
                    this.hideLoading();
                    if (hadMore) this.showLoadMore();
                    return;
                }
                reset();
            }
            this.afterRefreshProjects(data, requestId);
        };
        if (this.oldSearchString !== "") {
            Planet.ServerInterface.searchProjects(
                this.oldSearchString,
                this.sortBy,
                0,
                this.page + 1,
                onPage
            );
        } else {
            Planet.ServerInterface.downloadProjectList(
                this.searchMode,
                this.sortBy,
                0,
                this.page + 1,
                onPage
            );
        }
    }

    loadMoreProjects() {
        const Planet = this.Planet;
        const requestId = this._requestId;

        this.showLoading();
        this.hideLoadMore(true);

        if (this.oldSearchString !== "") {
            Planet.ServerInterface.searchProjects(
                this.oldSearchString,
                this.sortBy,
                this.index,
                this.index + this.page + 1,
                data => this.afterRefreshProjects(data, requestId)
            );
        } else {
            Planet.ServerInterface.downloadProjectList(
                this.searchMode,
                this.sortBy,
                this.index,
                this.index + this.page + 1,
                data => this.afterRefreshProjects(data, requestId)
            );
        }
    }

    search() {
        const Planet = this.Planet;

        if (this.searching) return;

        if (this.searchString === "") {
            // Search was cleared — restore the previous tag/browse view.
            this.oldSearchString = "";
            this.searching = false;
            this.showTags();
            this.refreshProjects(); // uses this.searchMode (the active tag / All Projects)
            return;
        }

        // A real search query — go into search mode.
        const requestId = ++this._requestId;
        this.searching = true;
        this.hideBadgeError();
        this.hideTags();
        this.oldSearchString = this.searchString;
        this.index = 0;
        this._cleanupCards();
        document.getElementById("global-projects").replaceChildren();
        this.showLoading();
        this.hideLoadMore();
        Planet.ServerInterface.searchProjects(
            this.oldSearchString,
            this.sortBy,
            this.index,
            this.index + this.page + 1,
            data => this.afterRefreshProjects(data, requestId)
        );
    }

    _cleanupCards() {
        if (Array.isArray(this.cards)) {
            this.cards.forEach(card => {
                if (card && card.cleanup) {
                    card.cleanup();
                }
            });
        }
        this.cards = [];
    }

    afterSearch() {
        this.searching = false;

        if (this.searchString !== this.oldSearchString) this.search();
    }

    afterRefreshProjects(data, requestId = this._requestId) {
        if (requestId !== this._requestId) return;

        if (data.success) {
            this._offline = false;
            this.addProjects(data.data, requestId);
        } else {
            this.throwOfflineError();
        }
    }

    addProjects(data, requestId = this._requestId) {
        const toDownload = [];
        this.batchHasOfflineError = false;

        for (let i = 0; i < data.length; i++) {
            if (this.cache.hasOwnProperty(data[i][0])) {
                const visibility = Number(this.cache[data[i][0]].visible);
                if (
                    this.cache[data[i][0]].metadataStale ||
                    (this.searchMode === "USER_PROJECTS" && visibility !== 0 && visibility !== 1) ||
                    this.cache[data[i][0]].ProjectLastUpdated !== data[i][1]
                )
                    toDownload.push(data[i]);
            } else toDownload.push(data[i]);
        }

        this.loadCount = toDownload.length;
        const l = data.length;

        if (l === this.page + 1) data.pop();
        const hasMore = l >= this.page + 1;

        if (l === 0) {
            if (this.index === 0) {
                // Initial load returned nothing — show the empty-state message.
                this.throwNoProjectsError();
            } else if (this.cards.length === 0) {
                this.throwNoProjectsError();
            } else {
                // Load-more returned nothing — pagination is exhausted.
                // Keep the cards already rendered; just hide the Load More button.
                this.hideLoadMore();
            }
            this.afterAddProjects();
        } else if (this.loadCount === 0) {
            const rendered = this.render(data, hasMore);

            if (!rendered || requestId !== this._requestId) return;

            hasMore ? this.showLoadMore() : this.hideLoadMore();
        } else if (hasMore) {
            this.downloadProjectsToCache(
                toDownload,
                function () {
                    const rendered = this.render(data, hasMore);

                    if (!rendered || requestId !== this._requestId) return;

                    this.showLoadMore();
                }.bind(this),
                requestId
            );
        } else {
            this.downloadProjectsToCache(
                toDownload,
                function () {
                    const rendered = this.render(data, hasMore);

                    if (!rendered || requestId !== this._requestId) return;

                    this.hideLoadMore();
                }.bind(this),
                requestId
            );
        }
    }

    downloadProjectsToCache(data, callback, requestId = this._requestId) {
        const Planet = this.Planet;
        this.loadCount = data.length;
        this.batchHasOfflineError = false;

        for (let i = 0; i < data.length; i++) {
            (function () {
                const id = data[i][0];
                Planet.ServerInterface.getProjectDetails(
                    id,
                    function (d) {
                        if (requestId !== this._requestId) return;
                        const tempid = id;
                        this.addProjectToCache(tempid, d, callback);
                    }.bind(this)
                );
            }).bind(this)();
        }
    }

    addProjectToCache(id, data, callback) {
        if (data.success) {
            this.cache[id] = data.data;
            this.cache[id].ProjectData = null;
            if (this.searchMode === "USER_PROJECTS" && Number(this.cache[id].visible) !== 1) {
                const card = this.cards.find(item => item.id === id);
                if (card) card.cleanup();
                this.cards = this.cards.filter(item => item.id !== id);
                document.getElementById(`global-project-open-${id}`)?.closest(".col")?.remove();
            }
        } else if (data.error === "PROJECT_NOT_FOUND") {
            delete this.cache[id];
        } else {
            this.batchHasOfflineError = true;
        }

        this.loadCount -= 1;
        if (this.loadCount <= 0) callback();
    }

    forceAddToCache(id, callback) {
        this.hideBadgeError();
        const requestId = this._requestId;
        this.Planet.ServerInterface.getProjectDetails(
            id,
            function (d) {
                if (requestId !== this._requestId) return;
                this.afterForceAddToCache(id, d, callback);
            }.bind(this),
            true
        );
    }

    afterForceAddToCache(id, data, callback) {
        if (data.success) {
            this.cache[id] = data.data;
            this.cache[id].ProjectData = null;
            this.hideBadgeError();
            callback();
        } else if (data.error === "PROJECT_NOT_FOUND") {
            delete this.cache[id];
            this.showBadgeError(_("This project is no longer available."));
        } else {
            this.showBadgeError(_("Could not load the published project. Try again."));
        }
    }

    showBadgeError(message) {
        this.hideBadgeError();

        const list = document.getElementById("global-projects");
        if (!list || !list.parentNode) return;

        const error = document.createElement("div");
        error.id = "global-badge-error";
        error.className = "container center-align";
        error.textContent = message;
        list.parentNode.insertBefore(error, list);
    }

    hideBadgeError() {
        const error = document.getElementById("global-badge-error");
        if (error) error.remove();
    }

    getData(id, callback, error) {
        if (error === undefined) error = null;

        if (this.cache[id] === undefined || this.cache[id].ProjectData === null)
            this.downloadDataToCache(id, callback, error);
        else callback(this.cache[id].ProjectData);
    }

    downloadDataToCache(id, callback, error) {
        if (error === undefined) error = null;

        const cacheEntry = this.cache[id] ?? null;
        const expectedUpdatedAt = this.cache[id]?.ProjectLastUpdated || null;

        this.Planet.ServerInterface.downloadProject(
            id,
            function (data) {
                this.afterDownloadData(id, data, callback, error, cacheEntry);
            }.bind(this),
            expectedUpdatedAt
        );
    }

    afterDownloadData(id, data, callback, error, cacheEntry = this.cache[id]) {
        const Planet = this.Planet;

        if (error === undefined) error = null;

        if (data.success) {
            const projectData = Planet.ProjectStorage.decodeTB(data.data);
            if (id in this.cache) {
                if (this.cache[id] === cacheEntry) {
                    this.cache[id].ProjectData = projectData;
                }
                callback(projectData);
            } else callback(projectData);
        } else {
            if (error !== null) {
                error();
            } else if (Planet.SaveInterface && Planet.SaveInterface.showToast) {
                Planet.SaveInterface.showToast(
                    _("Could not load project. Please check your connection and try again."),
                    true
                );
            }
        }
    }

    cleanContainer() {
        const element = document.getElementById("global-projects").firstElementChild;
        const list = element?.classList ?? "empty";

        if (list === "empty") return;

        list.forEach(name => {
            if (name === "container" || name === "center-align") {
                element.remove();
                return;
            }
        });
    }

    render(data, hasMore = false) {
        // Make sure the container doesn't display the offline or no-projects message even when cards are being rendered.
        this.cleanContainer();
        if (this.searchMode === "USER_PROJECTS") {
            data = data.filter(idAndDate => {
                const project = this.cache[idAndDate[0]];
                return project && Number(project.visible) === 1;
            });
        }

        const renderedIds = new Map(this.cards.map((card, index) => [card.id, index]));
        data = data.filter(([repoName]) => {
            if (!renderedIds.has(repoName)) {
                renderedIds.set(repoName, null);
                return true;
            }
            const index = renderedIds.get(repoName);
            if (index === null) return false;
            const card = this.cards[index];
            const updatedAt = this.cache[repoName]?.ProjectLastUpdated;
            const previous = card.ProjectData?.ProjectLastUpdated;
            if (updatedAt && (!previous || updatedAt > previous)) {
                const replacement = new GlobalCard(this.Planet);
                replacement.init(repoName);
                card.cleanup();
                replacement.render(card.element);
                this.cards[index] = replacement;
            }
            return false;
        });

        if (data.length === 0) {
            if (hasMore) {
                const requestId = this._requestId;
                this.afterAddProjects();
                if (requestId === this._requestId) this.loadMoreProjects();
            } else {
                this.hideLoadMore();
                if (this.cards.length === 0) {
                    if (this.batchHasOfflineError) {
                        this.throwOfflineError();
                        return false;
                    }
                    this.throwNoProjectsError();
                }
                this.afterAddProjects();
            }
            return false;
        }

        let rendered = 0;
        for (let i = 0; i < data.length; i++) {
            if (
                this.cache.hasOwnProperty(data[i][0]) &&
                (this.searchMode !== "USER_PROJECTS" ||
                    Number(this.cache[data[i][0]].visible) === 1)
            ) {
                const g = new GlobalCard(this.Planet);
                g.init(data[i][0]);
                g.render();
                this.cards.push(g);
                rendered++;
            } else {
                // Project failed to load (e.g. unpublished fork, 404) — skip it
                // instead of crashing the entire grid.
                console.warn(`[GlobalPlanet] render: skipping ${data[i][0]} — not in cache`);
            }
        }

        // If nothing rendered at all, show "no projects" rather than an empty grid.
        if (rendered === 0 && data.length > 0) {
            if (this.batchHasOfflineError) {
                this.throwOfflineError();
            } else {
                this.throwNoProjectsError();
            }
            return;
        }

        this.afterAddProjects();
        return true;
    }

    afterAddProjects() {
        this.index += this.page;
        this.hideLoading();
        this.Planet._finishReconnectRecovery?.();

        if (this.oldSearchString !== "") this.afterSearch();
    }

    recoverFromOffline() {
        if (!this._offline) return false;

        this._offline = false;
        this.refreshProjects();
        return true;
    }

    // Both error screens end whatever list was loading. A search that ends here never
    // reaches afterSearch(), so clear the flag too, or search() ignores every later
    // query (and the clear button) until reload.
    throwOfflineError() {
        const wasSearching = this.searching;
        this._offline = true;
        this.searching = false;
        this.hideLoading();
        this.hideLoadMore();

        document
            .getElementById("global-projects")
            .replaceChildren(this._createMessage(this.offlineMessage));

        this.Planet._scheduleReconnectRetry?.();

        if (wasSearching && this.oldSearchString !== "") this.afterSearch();
    }

    throwNoProjectsError() {
        this.searching = false;
        this.hideLoading();
        this.hideLoadMore();

        document
            .getElementById("global-projects")
            .replaceChildren(this._createMessage(this.noProjectsMessage));

        this.Planet._finishReconnectRecovery?.();
    }

    _createMessage(text) {
        const message = document.createElement("div");
        message.className = "container center-align";
        message.textContent = text;
        return message;
    }

    hideLoading() {
        this.isLoadingProjects = false;
        document.getElementById("global-load").style.display = "none";
    }

    showLoading() {
        this.isLoadingProjects = true;
        document.getElementById("global-load").style.display = "block";
    }

    hideLoadMore(temporary = false) {
        this._morePending = temporary;
        document.getElementById("load-more-projects").style.display = "none";
        this.loadButtonShown = false;
        this._detachScrollObserver();
    }

    showLoadMore() {
        this._morePending = false;
        const l = document.getElementById("load-more-projects");
        if (l) {
            l.style.display = "block";
            l.classList.remove("disabled");
        }
        this.loadButtonShown = true;
        this._attachScrollObserver();
    }

    // ── Infinite scroll helpers ───────────────────────────────────────────

    /**
     * Creates (or reuses) an IntersectionObserver that watches
     * #infinite-scroll-sentinel.  When the sentinel enters the viewport
     * and more pages are available, the next page is loaded automatically.
     */
    _attachScrollObserver() {
        const sentinel = document.getElementById("infinite-scroll-sentinel");
        if (!sentinel) return;

        // Reuse an existing observer rather than stacking multiple ones.
        if (this._scrollObserver) {
            this._scrollObserver.observe(sentinel);
            return;
        }

        this._scrollObserver = new IntersectionObserver(
            entries => {
                const entry = entries[0];
                if (entry.isIntersecting && this.loadButtonShown) {
                    this.loadMoreProjects();
                }
            },
            {
                // Start loading a little before the sentinel actually
                // reaches the bottom edge of the viewport.
                rootMargin: "200px"
            }
        );

        this._scrollObserver.observe(sentinel);
    }

    /** Stops watching the sentinel (called when there are no more pages). */
    _detachScrollObserver() {
        if (this._scrollObserver) {
            this._scrollObserver.disconnect();
        }
    }

    hideTags() {
        document.getElementById("tagscontainer").style.display = "none";
    }

    showTags() {
        document.getElementById("tagscontainer").style.display = "block";
    }

    openGlobalProject(id, error) {
        const Planet = this.Planet;

        if (error === undefined) error = null;

        this.getData(
            id,
            data => {
                let remixedName;
                let language = localStorage.languagePreference;
                if (id in this.cache) {
                    if (language === "ja") {
                        remixedName = `「${this.cache[id].ProjectName}」${this.remixPrefix}`;
                    } else {
                        remixedName = `${this.remixPrefix} ${this.cache[id].ProjectName}`;
                    }
                    Planet.ProjectStorage.initialiseNewProject(
                        remixedName,
                        data,
                        this.cache[id].ProjectImage
                    ).then(async newId => {
                        await this._saveRemixCredit(newId, id);
                        // Remix has no GitHub repo yet — clear git state in parent toolbar.
                        Planet._postGitState(newId);
                    });
                } else {
                    if (language === "ja") {
                        remixedName = `「${_("My Project")}」${this.remixPrefix}`;
                    } else {
                        remixedName = `${this.remixPrefix}  ${_("My Project")}`;
                    }
                    Planet.ProjectStorage.initialiseNewProject(remixedName, data, null).then(
                        async newId => {
                            await this._saveRemixCredit(newId, id);
                            Planet._postGitState(newId);
                        }
                    );
                }

                Planet.loadProjectFromData(data);
            },
            error
        );
    }

    /**
     * Saves which Planet project a remix came from. A failed save is only
     * logged, so the remix still opens and the toolbar still gets its git state.
     *
     * @param {string} newId  project ID of the remix
     * @param {string} id     repo name of the original project
     */
    async _saveRemixCredit(newId, id) {
        const originalName = (this.cache[id] && this.cache[id].ProjectName) || "";
        try {
            await this.Planet.ProjectStorage.setRemixedFrom(newId, id, originalName);
        } catch (err) {
            console.error("[GlobalPlanet] Could not save the remix credit:", err);
        }
    }

    /**
     * Forks a global project on GitHub (creates a new repo + new key),
     * then opens the forked project data in Music Blocks so the student
     * can edit it immediately.
     *
     * @param {string} id     - source repoName
     * @param {Function} [error] - optional error callback
     */
    forkGlobalProject(id, forkBtnArg, error) {
        const Planet = this.Planet;
        if (error === undefined) error = null;

        // Show a loading indicator on the fork button
        const forkBtn = forkBtnArg || document.getElementById(`global-project-fork-${id}`);
        if (forkBtn) forkBtn.classList.add("disabled");

        Planet.ServerInterface.forkProject(id, result => {
            if (forkBtn) forkBtn.classList.remove("disabled");

            if (!result.success) {
                console.error("[GlobalPlanet] Fork failed:", result.error);
                if (error) error();
                return;
            }

            const forkedRepoName = result.repository;
            const forkedData = result.projectData;

            let remixedName;
            const language = localStorage.languagePreference;
            const originalName = (this.cache[id] && this.cache[id].ProjectName) || id;

            if (language === "ja") {
                remixedName = `「${originalName}」${this.remixPrefix}`;
            } else {
                remixedName = `${this.remixPrefix} ${originalName}`;
            }

            // Build the PublishedData stub so that when the student later
            // clicks Publish, Publisher.js knows the repo already exists on
            // GitHub and only needs visible=1 flipped — no new repo created.
            // We store this in GitRepoData (NOT PublishedData) so the local
            // card does not falsely show the "published" cloud icon.
            // Also carry over the original's description and tags so the
            // publish form can pre-populate them for the student to edit.
            const originalCache = this.cache[id] || {};
            const forkDescription = originalCache.ProjectDescription || result.description || "";
            const forkTags = originalCache.ProjectTags
                ? Array.isArray(originalCache.ProjectTags)
                    ? originalCache.ProjectTags
                    : [originalCache.ProjectTags]
                : [];

            // If the fork returned project data directly, decode then open it.
            // Otherwise fall back to fetching it via getData().
            if (forkedData) {
                // forkedData is a base64+URI-encoded string (same as getProjectData
                // returns).  decodeTB() must be applied before loadProjectFromData.
                const decoded = Planet.ProjectStorage.decodeTB(forkedData);
                // Pass null for publishedData — fork is NOT published yet.
                Planet.ProjectStorage.initialiseNewProject(
                    remixedName,
                    decoded,
                    (this.cache[id] && this.cache[id].ProjectImage) || null,
                    null
                ).then(async newId => {
                    // Record the GitHub repo link + original metadata separately
                    // so Publisher can flip visible=1 without creating a duplicate repo.
                    await Planet.ProjectStorage.addGitRepoData(
                        newId,
                        forkedRepoName,
                        forkDescription,
                        forkTags
                    );
                    await this._saveRemixCredit(newId, id);
                    // Notify parent toolbar of the forked project's git state so
                    // Time Travel is available immediately after fork.
                    Planet._postGitState(newId);
                });
                Planet.loadProjectFromData(decoded);
            } else {
                this.getData(
                    forkedRepoName,
                    data => {
                        Planet.ProjectStorage.initialiseNewProject(
                            remixedName,
                            data,
                            (this.cache[id] && this.cache[id].ProjectImage) || null,
                            null
                        ).then(async newId => {
                            await Planet.ProjectStorage.addGitRepoData(
                                newId,
                                forkedRepoName,
                                forkDescription,
                                forkTags
                            );
                            await this._saveRemixCredit(newId, id);
                            Planet._postGitState(newId);
                        });
                        Planet.loadProjectFromData(data);
                    },
                    error
                );
            }
        });
    }

    mergeGlobalProject(id, error) {
        const Planet = this.Planet;

        if (error === undefined) error = null;

        this.getData(
            id,
            data => {
                let remixedName;
                if (id in this.cache) {
                    remixedName = Planet.ProjectStorage.getCurrentProjectName();
                    Planet.ProjectStorage.initialiseNewProject(
                        remixedName,
                        data,
                        this.cache[id].ProjectImage
                    );
                } else {
                    remixedName = `${this.remixPrefix}  ${_("My Project")}`;
                    Planet.ProjectStorage.initialiseNewProject(remixedName, data, null);
                }

                Planet.loadProjectFromData(data, true);
            },
            error
        );
    }

    destroy() {
        clearTimeout(this.searchDebounce);
        this.searchDebounce = null;

        this.listenerRefs.forEach(({ el, type, bound }) => {
            el.removeEventListener(type, bound);
        });
        this.listenerRefs = [];
        if (this.ProjectViewer) {
            this.ProjectViewer.destroy();
        }
    }

    init() {
        const Planet = this.Planet;

        const register = (elemId, type, handler) => {
            const el = document.getElementById(elemId);
            if (!el) return;
            const bound = handler.bind(this);
            el.addEventListener(type, bound);
            this.listenerRefs.push({ el, type, bound });
        };

        const globalTitle = document.getElementById("globaltitle");
        const globalContents = document.getElementById("globalcontents");
        const startupOffline = document.getElementById("global-startup-offline");

        if (!Planet.ConnectedToServer) {
            globalTitle.textContent = _("Cannot connect to server");
            globalContents.style.display = "none";

            if (!startupOffline) {
                const offline = document.createElement("div");
                offline.id = "global-startup-offline";
                offline.appendChild(this._createMessage(this.offlineMessage));
                globalContents.insertAdjacentElement("afterend", offline);
            }
        } else {
            globalTitle.textContent = _("Explore Projects");
            globalContents.style.display = "";

            if (startupOffline) startupOffline.remove();
            jQuery("#sort-select").material_select(evt => {
                this.sortBy = document.getElementById("sort-select").value;
                this.refreshProjects();
            });
            const sortByLabel = document.getElementById("option-sort-by");
            if (sortByLabel) {
                jQuery("#sort-select")
                    .siblings("input.select-dropdown")
                    .attr("aria-label", sortByLabel.textContent);
            }

            jQuery("#sort-select")
                .siblings(".select-dropdown, .caret")
                .on("mousedown", function (e) {
                    var input = jQuery(this).parent().find("input.select-dropdown");
                    if (input.hasClass("active")) {
                        e.preventDefault();
                        // Block the upcoming click from reopening the dropdown
                        jQuery(this).one("click", function (clickEvt) {
                            clickEvt.preventDefault();
                            clickEvt.stopImmediatePropagation();
                        });
                        // Close the dropdown
                        jQuery(document).trigger("click");
                    }
                });

            if (Planet.IsMusicBlocks) {
                this.defaultMainTags = ["Music"];
                this.specialTags = [
                    {
                        name: "All Projects",
                        func: this.searchAllProjects.bind(this),
                        defaultTag: true
                    },
                    {
                        name: "My Projects",
                        func: this.searchMyProjects.bind(this),
                        defaultTag: false
                    }
                ];
            } else {
                this.defaultMainTags = [];
                this.specialTags = [
                    {
                        name: "All Projects",
                        func: this.searchAllProjects.bind(this),
                        defaultTag: true
                    },
                    {
                        name: "My Projects",
                        func: this.searchMyProjects.bind(this),
                        defaultTag: false
                    }
                ];
            }

            this.initTagList();

            register("load-more-projects", "click", function (evt) {
                if (this.loadButtonShown) {
                    this.loadMoreProjects();
                }
            });

            const scheduleGlobalSearch = value => {
                clearTimeout(this.searchDebounce);

                this.searchDebounce = setTimeout(() => {
                    this.searchDebounce = null;
                    this.searchString = value.trim();
                    this.search();
                }, 300);
            };

            register("global-search", "compositionstart", function () {
                clearTimeout(this.searchDebounce);
                this.searchDebounce = null;
                this.searchString = this.oldSearchString;
            });

            register("global-search", "input", function (evt) {
                if (evt.isComposing) return;

                scheduleGlobalSearch.call(this, evt.target.value);
            });

            register("global-search", "compositionend", function (evt) {
                scheduleGlobalSearch.call(this, evt.target.value);
            });

            register("global-search", "keydown", function (evt) {
                if (evt.key === "Enter" && !evt.isComposing && evt.keyCode !== 229) {
                    clearTimeout(this.searchDebounce);
                    this.searchString = document.getElementById("global-search").value.trim();
                    this.search();
                }
            });

            register("search-close", "click", function () {
                clearTimeout(this.searchDebounce);

                const input = document.getElementById("global-search");
                input.value = "";
                this.searchString = "";

                input.focus({ preventScroll: true });

                document.getElementById("search-close").style.display = "none";
                this.search();
            });

            this.ProjectViewer = new ProjectViewer(Planet);
            this.ProjectViewer.init();
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { GlobalPlanet };
}
