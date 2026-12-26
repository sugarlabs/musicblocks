// Copyright (c) 2026 Harihara Vardhan K
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global _, MBDialog, MB_GIT_BACKEND_URL, pubsub, ErrorHandler */
/* exported GitDropdownUI */

const gitStorage = {
    _memory: new Map(),

    _reset() {
        this._memory.clear();
    },

    getItem(key) {
        const pending = this._memory.get(key);
        try {
            const stored = localStorage.getItem(key);
            if (pending) {
                if (
                    stored === pending.previous ||
                    (pending.previous === undefined && stored === null)
                ) {
                    return pending.value;
                }
                this._memory.delete(key);
            }
            return stored;
        } catch (error) {
            window.ErrorHandler?.debug?.(`Could not read the stored git state (${key}):`, error);
            return pending ? pending.value : null;
        }
    },

    setItem(key, value) {
        this._write(key, String(value));
    },

    removeItem(key) {
        this._write(key, null);
    },

    _write(key, value) {
        try {
            if (value === null) {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, value);
            }
            this._memory.delete(key);
        } catch (error) {
            let previous;
            try {
                previous = localStorage.getItem(key);
            } catch {
                previous = this._memory.get(key)?.previous;
            }
            this._memory.set(key, { value, previous });
            window.ErrorHandler?.debug?.(`Could not update the stored git state (${key}):`, error);
        }
    }
};

class GitDropdownUI {
    constructor() {
        this.activity = null;
        this._BASE_URL = "";
        this._prefetchPromise = null;
        this._prefetchRepo = null;
        this._acknowledgedSaveOrders = new Map();
        this._saveSequence = 0;
        this.RequestTimeout = 20_000;
        // sha -> Promise of the parsed project at that saved moment
        this._commitDataCache = new Map();
        this._changeSummaryPromise = null;
        this._pendingRestoreId = 0;
        this._activeRestoreOwnerId = 0;
        // Only the newest moments get a "what changed" line, to keep fetches low
        this._MAX_CHANGE_SUMMARIES = 10;
        this._HIDDEN_BLOCKS = new Set(["hidden", "hiddennoflow", "vspace"]);
        // Saved with start and drum blocks, but they only track where the mouse
        // ended up, so running the project doesn't count as an edit.
        this._TURTLE_STATE = new Set([
            "id",
            "xcor",
            "ycor",
            "heading",
            "color",
            "shade",
            "pensize",
            "grey"
        ]);
    }

    init(activity) {
        this.activity = activity;
        const backendUrl =
            (typeof window !== "undefined" && window.MB_GIT_BACKEND_URL) ||
            "https://git-planet.sugarlabs.org";
        this._BASE_URL = backendUrl.replace(/\/$/, "") + "/api/github";

        // Tracks whether the Time Travel panel is currently open.
        // Used by the MB_SYNC_COMPLETE handler to decide whether to auto-refresh.
        this._historyPanelOpen = false;

        this._syncMenuState();
        this._bindButtons();

        // Listen for messages from the planet iframe.
        window.addEventListener("message", e => {
            if (!e.data) return;

            // Only accept same-origin messages (prevents cross-origin spoofing).
            if (e.origin !== window.location.origin) return;

            // Only accept messages from the planet iframe's content window.
            const planetIframeWin = (() => {
                try {
                    const f = document.getElementById("planet-iframe");
                    return f ? f.contentWindow : null;
                } catch (_) {
                    return null;
                }
            })();
            if (!planetIframeWin || e.source !== planetIframeWin) return;

            if (e.data.type === "MB_GIT_STATE") {
                this._applyGitState(
                    e.data.repoName || "",
                    e.data.hashedKey || "",
                    e.data.projectName || ""
                );
                // Persist the planet project ID so MB_OFFLINE_COMMIT can include it
                // even after the iframe re-initialises (online-created project + go offline).
                if (e.data.projectId) {
                    gitStorage.setItem("mbGitCurrentProjectId", e.data.projectId);
                }
            } else if (e.data.type === "MB_NEW_PROJECT") {
                // User confirmed New Project from inside the planet iframe.
                // Clear all git tracking immediately — same as _afterDelete in activity.js.
                gitStorage.removeItem("mbGitRepoName");
                gitStorage.removeItem("mbGitHashedKey");
                gitStorage.removeItem("mbGitDisplayName");
                gitStorage.removeItem("mbGitLastSavedHash");
                gitStorage.removeItem("mbGitCurrentSha");
                gitStorage.removeItem("mbGitCurrentDraftId");
                gitStorage.removeItem("mbGitCurrentProjectId");
                this.clearForNewProject();
            } else if (e.data.type === "MB_SYNC_COMPLETE" || e.data.type === "MB_HISTORY_CHANGED") {
                // OfflineCommitManager finished pushing drafts to GitHub.
                // 1. Show a success toast so the student knows their offline saves landed.
                const count = e.data.synced || 0;
                const synced =
                    count === 1
                        ? _("1 offline save synced to GitHub")
                        : _("%s offline saves synced to GitHub").replace(/%s/g, count);
                if (e.data.type === "MB_SYNC_COMPLETE") this._showToast(synced + " ✔", "success");
                // 2. Invalidate the prefetch cache so the panel shows live data.
                this._prefetchPromise = null;
                this._prefetchCommits();
                // 3. If the Time Travel panel is open, auto-refresh it.
                if (this._historyPanelOpen) {
                    this._showHistoryPanel();
                }
            }
        });

        // Pre-fetch commits in the background so Time Travel opens instantly
        if (this._getRepoName()) {
            this._prefetchCommits();
        }
    }

    onSaveLocally(projectId = this._getProjectGitData()?.projectId) {
        if (!this._isOpenProject(projectId)) return;
        if (this.activity?.blocks?.isLoading?.()) {
            if (typeof this.activity.blocks.runAfterLoad === "function") {
                this.activity.blocks.runAfterLoad(() => this.onSaveLocally(projectId));
            }
            return;
        }
        this._recordBaselineHash(projectId);
    }

    _recordBaselineHash(projectId, snapshotData = null) {
        if ((snapshotData === null || !projectId) && !this._isOpenProject(projectId)) return;
        try {
            const data =
                snapshotData !== null
                    ? typeof snapshotData === "string"
                        ? snapshotData
                        : JSON.stringify(snapshotData)
                    : this.activity.prepareExport();
            if (data) {
                this._setLastSavedHash(this._dirtyCheckHash(data), projectId);
            }
        } catch (e) {
            // Dirty checking is best-effort.
        }
    }

    /**
     * Applies a git state received from the planet iframe (MB_GIT_STATE).
     * Updates localStorage and refreshes the "My Project" toolbar menu.
     *
     * @param {string} repoName   - repo slug, or "" to clear
     * @param {string} hashedKey  - ownership key for the repo
     */
    _applyGitState(repoName, hashedKey, displayName) {
        if (repoName) {
            gitStorage.setItem("mbGitRepoName", repoName);
            gitStorage.setItem("mbGitHashedKey", hashedKey || "");
            // Store the user-facing display name if provided; preserve any
            // existing name if not (e.g. from a plain MB_GIT_STATE ping).
            if (displayName) {
                gitStorage.setItem("mbGitDisplayName", displayName);
            }
        } else {
            gitStorage.removeItem("mbGitRepoName");
            gitStorage.removeItem("mbGitHashedKey");
            gitStorage.removeItem("mbGitDisplayName");
        }
        this._syncMenuState();
        if (repoName) {
            // Reset and restart the prefetch for the new project.
            this._prefetchPromise = null;
            this._prefetchCommits();
        }
    }

    _getProjectGitData() {
        const planet = this.activity && this.activity.planet;
        return planet && typeof planet.getCurrentGitRepoData === "function"
            ? planet.getCurrentGitRepoData()
            : null;
    }

    _projectKey(key, projectId = this._getProjectGitData()?.projectId) {
        return projectId ? key + ":" + projectId : key;
    }

    _isOpenProject(projectId) {
        return this._getProjectGitData()?.projectId === projectId;
    }

    /**
     * Returns "Remixed from <name>" when the open project is a remix of a
     * Planet project, or "" when it isn't.
     */
    _remixCreditText() {
        const source = this._getProjectGitData()?.remixedFrom;
        if (!source || !source.repoName) return "";
        const name = source.projectName || this._prettifyRepoName(source.repoName);
        return _("Remixed from %s").replace(/%s/g, () => name);
    }

    _getRepoName() {
        const gitData = this._getProjectGitData();
        return gitData ? gitData.repoName : gitStorage.getItem("mbGitRepoName") || "";
    }
    _getDisplayName() {
        let liveName = "";
        try {
            if (
                this.activity &&
                this.activity.planet &&
                typeof this.activity.planet.getCurrentProjectName === "function"
            ) {
                liveName = this.activity.planet.getCurrentProjectName();
            }
        } catch (_) {
            /* ignore error if planet interface is not ready */
        }
        return (
            liveName ||
            gitStorage.getItem("mbGitDisplayName") ||
            this._prettifyRepoName(this._getRepoName())
        );
    }
    _getHashedKey() {
        const gitData = this._getProjectGitData();
        return gitData ? gitData.hashedKey : gitStorage.getItem("mbGitHashedKey") || "";
    }
    _getLastSavedHash() {
        return gitStorage.getItem(this._projectKey("mbGitLastSavedHash")) || "";
    }
    _setLastSavedHash(h, projectId = this._getProjectGitData()?.projectId) {
        gitStorage.setItem(this._projectKey("mbGitLastSavedHash", projectId), h);
    }

    // ─── Connectivity detection ───────────────────────────────────────────────

    /**
     * Returns whether the browser currently has network connectivity.
     * Uses navigator.onLine — the browser updates this synchronously when
     * the OS-level network interface goes up or down, so it is reliable for
     * detecting "no network at all" (WiFi off, cable unplugged).
     *
     * We do NOT probe /health here. The express backend being slow is a separate
     * concern handled by the AbortController in _doCommit. This check only
     * answers "does the device have any network?" so we can skip the fetch
     * entirely when we already know the answer is no.
     *
     * @returns {boolean}
     */
    _isOffline() {
        return !navigator.onLine;
    }

    /**
     * Returns a promise that resolves with the first matching postMessage
     * from the planet iframe, or rejects after a timeout.
     *
     * @param {string}  type      Message type to wait for
     * @param {number}  [timeout] Max wait in ms (default 10 000)
     * @returns {Promise<MessageEvent>}
     */
    _waitForMessage(type, timeout = 10_000, requestId) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                window.removeEventListener("message", handler);
                reject(new Error(`Timeout waiting for ${type}`));
            }, timeout);

            function handler(e) {
                // Reject messages from other origins.
                if (e.origin !== window.location.origin) return;
                if (
                    e.data &&
                    e.data.type === type &&
                    (requestId === undefined || e.data.requestId === requestId)
                ) {
                    clearTimeout(timer);
                    window.removeEventListener("message", handler);
                    resolve(e.data);
                }
            }
            window.addEventListener("message", handler);
        });
    }

    _prefetchCommits(repoName = this._getRepoName()) {
        if (!repoName || typeof fetch !== "function") return;

        this._prefetchRepo = repoName;
        this._prefetchPromise = fetch(
            `${this._BASE_URL}/commitHistory?repoName=${encodeURIComponent(repoName)}`
        )
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then(raw => {
                const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
                return list.map(c => ({
                    sha: c.sha,
                    message: c.commit?.message || c.message || _("Saved moment"),
                    date: c.commit?.author?.date || c.date || null
                }));
            })
            .catch(e => {
                console.error("[GitDropdownUI] Prefetch error:", e);
                return null; // Silent fail for prefetch
            });
    }

    _syncMenuState(repoName = this._getRepoName()) {
        const hasRepo = !!repoName;
        const itemCreate = document.getElementById("git-item-create");
        const itemCommit = document.getElementById("git-item-commit");
        const itemHistory = document.getElementById("git-item-history");

        if (itemCreate) itemCreate.style.display = hasRepo ? "none" : "list-item";
        if (itemCommit) itemCommit.style.display = hasRepo ? "list-item" : "none";
        if (itemHistory) itemHistory.style.display = hasRepo ? "list-item" : "none";

        const btn = document.getElementById("gitProjectBtn");
        if (btn) {
            const tip = hasRepo
                ? _("My project: %s").replace(/%s/g, () => this._getDisplayName())
                : _("Start tracking my project");
            btn.setAttribute("data-tooltip", tip);
            btn.setAttribute("aria-label", tip);

            const tooltipId = btn.getAttribute("data-tooltip-id");
            if (tooltipId) {
                const tooltipEl = document.getElementById(tooltipId);
                if (tooltipEl) {
                    const span = tooltipEl.querySelector("span");
                    if (span) {
                        span.textContent = tip;
                    }
                }
            }
        }
    }

    /**
     * Called by activity.js when the user starts a fresh new project.
     * Clears all git tracking state so the new project starts with a clean slate.
     */
    clearForNewProject() {
        gitStorage.removeItem("mbGitRepoName");
        gitStorage.removeItem("mbGitHashedKey");
        gitStorage.removeItem("mbGitDisplayName");
        gitStorage.removeItem("mbGitLastSavedHash");
        gitStorage.removeItem("mbGitCurrentSha");
        gitStorage.removeItem("mbGitCurrentDraftId");
        gitStorage.removeItem("mbGitCurrentProjectId");
        // Invalidate any cached commit list from the previous project
        this._prefetchPromise = null;
        this._syncMenuState();
    }

    /**
     * Hides all visible Materialize tooltip nodes in the document.
     *
     * Why not data-tooltip-id: toolbar-ui.js's click handler calls
     * _syncMenuState() in the same tick, which updates the tooltip element
     * and causes Materialize to re-show it, undoing a synchronous hide.
     *
     * Why setTimeout(0): we need to run AFTER all synchronous click handlers
     * (including the toolbar-ui sync hook) have finished. A macrotask via
     * setTimeout is the simplest cross-browser way to achieve that.
     *
     * Materialize renders each tooltip as a .material-tooltip element appended
     * to <body>. Setting visibility:hidden is exactly what Materialize's own
     * mouseleave handler does and leaves internal plugin state intact.
     */
    _dismissAllTooltips() {
        setTimeout(() => {
            document.querySelectorAll(".material-tooltip").forEach(tip => {
                tip.style.visibility = "hidden";
                tip.style.opacity = "0";
            });
        }, 0);
    }

    _bindButtons() {
        const btn = document.getElementById("gitProjectBtn");
        if (btn) {
            const sync = () => this._syncMenuState();
            btn.addEventListener("mouseenter", sync);
            btn.addEventListener("focus", sync);
            // Dismiss the hover tooltip after the dropdown opens.
            // Deferred so it runs after toolbar-ui's own click → _syncMenuState.
            btn.addEventListener("click", () => this._dismissAllTooltips());
        }

        const bind = (id, fn) => {
            const el = document.getElementById(id);
            if (el) {
                el.onclick = e => {
                    e.preventDefault();
                    this._dismissAllTooltips();
                    fn();
                };
            }
        };
        bind("git-create", () => this._showCreateFlow());
        bind("git-commit", () => this._showCommitFlow());
        bind("git-history", () => this._showHistoryPanel());
    }

    async _showCreateFlow() {
        if (this._getRepoName()) {
            await window.MBDialog.alert(
                _(
                    'You are already tracking a project called "%s".\n\nTo track a new project, first use New Project (the + icon) to start fresh, then try again.'
                ).replace(/%s/g, () => this._getDisplayName()),
                _("Your Project is Tracked")
            );
            return;
        }

        const rawName = await window.MBDialog.prompt({
            title: _("Track My Project"),
            message: _("Give your project a name so you can find it later!"),
            defaultValue: this._getDefaultProjectName(),
            okText: _("Next"),
            cancelText: _("Cancel")
        });
        if (rawName === null || rawName.trim() === "") return;

        const desc = await window.MBDialog.prompt({
            title: _("About Your Project"),
            message: _("Write a short description of your project"),
            defaultValue: "",
            okText: _("Start Tracking"),
            cancelText: _("Cancel")
        });
        if (desc === null) return;

        // Use the unique fallback when no latin letter is left: an empty slug,
        // or only digits ("私の曲 1" -> "1"), which many names would share.
        const slug = this._sanitizeRepoName(rawName.trim());
        const repoName = /[a-z]/.test(slug) ? slug : this._fallbackRepoName();

        await this._doCreate(repoName, rawName.trim(), desc.trim());
    }

    async _doCreate(repoName, displayName, description) {
        const projectData = this._getProjectData();
        const projectId = this._getProjectGitData()?.projectId;
        const fullDesc = description || `${displayName} — a Music Blocks project`;

        try {
            const saveResult = await this.activity.saveLocally();
            if (saveResult === false || saveResult === null) {
                this._showToast(_("Could not save your project. Please try again."), "error");
                return;
            }
        } catch (e) {
            this._showToast(_("Could not save your project. Please try again."), "error");
            return;
        }
        const thumbnail = this._getThumbnail();

        // ── Instant offline pre-check ─────────────────────────────────────────
        // Same pattern as _doCommit: if the device has no network right now,
        // skip the fetch entirely and queue the repo creation locally.
        if (this._isOffline()) {
            this._showToast(
                _("You are offline. Your project will start tracking when you reconnect…"),
                "info"
            );
            const planetIframe = document.getElementById("planet-iframe");
            if (!planetIframe || !planetIframe.contentWindow) {
                this._showToast(_("Could not start tracking — planet frame unavailable."), "error");
                return;
            }

            planetIframe.contentWindow.postMessage(
                {
                    type: "MB_OFFLINE_CREATE",
                    repoName,
                    projectName: displayName,
                    description: fullDesc,
                    creatorName: "anonymous",
                    thumbnail,
                    tags: [],
                    projectId
                },
                "*"
            );

            try {
                const result = await this._waitForMessage("MB_OFFLINE_CREATE_RESULT");
                if (result.success) {
                    const offlineRepo = result.repository;
                    gitStorage.setItem("mbGitRepoName", offlineRepo);
                    gitStorage.setItem("mbGitHashedKey", "");
                    gitStorage.setItem("mbGitDisplayName", (displayName || "").trim());
                    this.onSaveLocally(projectId);
                    this._syncMenuState();
                    this._showToast(
                        _("Got it! We will set up tracking when you are back online.") + " ✔",
                        "success"
                    );
                } else {
                    this._showToast(
                        _("Could not start tracking — %s").replace(
                            /%s/g,
                            () => result.error || _("unknown error")
                        ),
                        "error"
                    );
                }
            } catch (e) {
                console.error("[GitDropdownUI] offline create bridge timeout:", e);
                this._showToast(_("Offline setup timed out — please try again."), "error");
            }
            return;
        }

        // ── Online path — direct fetch to backend ────────────────────────────
        // Wire AbortController to the offline event — same pattern as _doCommit.
        // If the network drops while POST /create is in-flight, abort immediately
        // and silently queue the repo creation instead of showing an error toast.
        const createController = new AbortController();
        const abortCreateOnOffline = () => createController.abort("offline");
        window.addEventListener("offline", abortCreateOnOffline, { once: true });

        const body = {
            repoName,
            projectName: displayName,
            description: fullDesc,
            creatorName: "anonymous",
            projectData,
            thumbnail,
            tags: []
        };

        const postCreate = name =>
            fetch(`${this._BASE_URL}/create`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...body, repoName: name }),
                signal: createController.signal
            });

        try {
            this._showToast(_("Setting up tracking…"), "info");
            let createdName = repoName;
            let res = await postCreate(createdName);

            // Repo names are shared by everyone, so a common name may already be
            // taken. The display name is stored separately, so retry once with a
            // short suffix (like the offline path does) before asking to rename.
            if (res.status === 422) {
                const suffix = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
                createdName = repoName.substring(0, 95).replace(/-+$/, "") + "-" + suffix;
                res = await postCreate(createdName);
            }

            window.removeEventListener("offline", abortCreateOnOffline);

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                if (res.status === 422) {
                    await window.MBDialog.alert(
                        _(
                            'That name is already taken. Try adding a word or number to make it unique (e.g. "%s 2").'
                        ).replace(/%s/g, () => displayName),
                        _("Name Already Taken")
                    );
                    return;
                }
                throw new Error(err.message || `HTTP ${res.status}`);
            }

            const data = await res.json();
            const savedRepoName = data.repoName || data.repository || createdName;
            const savedKey = data.hashedKey || data.key || "";
            gitStorage.setItem("mbGitRepoName", savedRepoName);
            gitStorage.setItem("mbGitHashedKey", savedKey);
            gitStorage.setItem("mb_git_key_" + savedRepoName, savedKey);
            // Store the user-facing display name so the toolbar tooltip shows
            // "My project: Guitar Song" instead of the sanitised repo slug.
            gitStorage.setItem("mbGitDisplayName", displayName);
            gitStorage.removeItem(this._projectKey("mbGitCurrentSha", projectId));
            gitStorage.removeItem(this._projectKey("mbGitCurrentDraftId", projectId));
            this._recordBaselineHash(projectId, projectData);
            if (this._isOpenProject(projectId)) {
                this._syncMenuState(savedRepoName);
                this._prefetchCommits(savedRepoName); // Refresh cache for this new repo
            }

            // Notify the planet iframe so it:
            //   1. Renames the local project to the user's chosen display name.
            //   2. Records GitRepoData (repoName + hashedKey) for this project.
            //   3. Refreshes the local planet card list.
            const planetIframe = document.getElementById("planet-iframe");
            if (planetIframe && planetIframe.contentWindow) {
                planetIframe.contentWindow.postMessage(
                    {
                        type: "MB_GIT_CREATED",
                        projectId,
                        repoName: savedRepoName,
                        hashedKey: savedKey,
                        displayName: displayName,
                        description: description
                    },
                    "*"
                );
            }

            this._showToast(
                _("Tracking started! Every moment you save will be remembered."),
                "success"
            );
        } catch (e) {
            window.removeEventListener("offline", abortCreateOnOffline);

            // Network failure mid-create (abort or TypeError) → silently queue offline
            const isNetworkFailure =
                e.name === "AbortError" || e instanceof TypeError || this._isOffline();

            if (isNetworkFailure) {
                console.warn("[GitDropdownUI] Network lost during create — queuing offline.", e);
                this._showToast(
                    _("You are offline. Your project will start tracking when you reconnect…"),
                    "info"
                );
                const planetIframe = document.getElementById("planet-iframe");
                if (!planetIframe || !planetIframe.contentWindow) {
                    this._showToast(
                        _("Could not start tracking — planet frame unavailable."),
                        "error"
                    );
                    return;
                }
                planetIframe.contentWindow.postMessage(
                    {
                        type: "MB_OFFLINE_CREATE",
                        repoName,
                        projectName: displayName,
                        description: fullDesc,
                        creatorName: "anonymous",
                        thumbnail,
                        tags: [],
                        projectId
                    },
                    "*"
                );
                try {
                    const result = await this._waitForMessage("MB_OFFLINE_CREATE_RESULT");
                    if (result.success) {
                        gitStorage.setItem("mbGitRepoName", result.repository);
                        gitStorage.setItem("mbGitHashedKey", "");
                        gitStorage.setItem("mbGitDisplayName", displayName);
                        this.onSaveLocally(projectId);
                        this._syncMenuState();
                        this._showToast(
                            _("Got it! We will set up tracking when you are back online.") + " ✔",
                            "success"
                        );
                    } else {
                        this._showToast(
                            _("Could not start tracking — %s").replace(
                                /%s/g,
                                () => result.error || _("unknown error")
                            ),
                            "error"
                        );
                    }
                } catch (e) {
                    this._showToast(_("Offline setup timed out — please try again."), "error");
                }
            } else {
                // Server-side error — still report it
                console.error("[GitDropdownUI] create server error:", e);
                this._showToast(
                    _("Could not start tracking — the server returned an error."),
                    "error"
                );
            }
        }
    }

    async _showCommitFlow() {
        const repoName = this._getRepoName();
        if (!repoName) {
            await window.MBDialog.alert(
                _('Start tracking your project first by clicking "Track my project".'),
                _("Not Tracking Yet")
            );
            return;
        }

        const projectId = this._getProjectGitData()?.projectId;
        const defaultMsg = this._defaultCommitMessage();
        const message = await window.MBDialog.prompt({
            title: _("Mark This Moment"),
            message: _("What did you change or add?"),
            defaultValue: defaultMsg,
            okText: _("Mark This Moment"),
            cancelText: _("Cancel")
        });
        if (message === null || !this._isOpenProject(projectId) || this._getRepoName() !== repoName)
            return;

        await this._doCommit(repoName, this._getHashedKey(), message.trim() || defaultMsg);
    }

    _acknowledgeSave(projectId, savedHash, saveOrder) {
        const previous = this._acknowledgedSaveOrders.get(projectId);
        if (saveOrder !== undefined && previous !== undefined && saveOrder < previous) return;
        if (saveOrder !== undefined) this._acknowledgedSaveOrders.set(projectId, saveOrder);
        if (!projectId && !this._isOpenProject(projectId)) return;
        try {
            if (savedHash) this._setLastSavedHash(savedHash, projectId);
            else this.onSaveLocally(projectId);
        } catch (error) {
            if (typeof ErrorHandler !== "undefined")
                ErrorHandler.recoverable(error, { operation: "gitSavedSnapshotHash" });
        }
    }

    _captureWorkspace() {
        return {
            projectId: this._getProjectGitData()?.projectId,
            repoName: this._getRepoName(),
            exported: this.activity.prepareExport()
        };
    }

    async _doCommit(repoName, hashedKey, commitMessage, snapshot) {
        if (snapshot && !this._isOpenProject(snapshot.projectId)) return false;
        const offlineManager = this.activity?.planet?.planet?.OfflineCommitManager;
        this._saveSequence = Math.max(Date.now(), this._saveSequence + 1);
        const saveOrder = offlineManager?.reserveSave?.() ?? this._saveSequence;
        let projectData;
        let savedHash;
        try {
            const exported = snapshot ? snapshot.exported : this.activity.prepareExport();
            projectData = JSON.parse(exported);
            if (!projectData || typeof projectData !== "object")
                throw new Error("Invalid project export");
            savedHash = this._dirtyCheckHash(exported);
        } catch (error) {
            if (typeof ErrorHandler !== "undefined")
                ErrorHandler.recoverable(error, { operation: "gitExportSnapshot" });
            this._showToast(_("Could not export this project. Please try saving again."), "error");
            return false;
        }
        const projectId = this._getProjectGitData()?.projectId;
        const server = projectId ? offlineManager?.server : undefined;
        const thumbnail = this._getThumbnail();

        const saveOffline = (uncertain = false, onlineBridge = false) =>
            this._saveOfflineDraft(
                repoName,
                hashedKey,
                projectData,
                commitMessage,
                projectId,
                savedHash,
                saveOrder,
                uncertain,
                server,
                ...(onlineBridge ? [true, thumbnail] : [])
            );

        // Only Planet can persist a save intent and serialize uploads for this project.
        if (!server) return saveOffline(false, !this._isOffline());

        if (this._isOffline()) {
            // Reserve a queue slot before reconnect can start another save.
            return offlineManager
                ._queueProjectOperation(projectId, saveOffline, () => saveOffline())
                .catch(error => {
                    if (typeof ErrorHandler !== "undefined")
                        ErrorHandler.recoverable(error, { operation: "gitOfflineDraftQueue" });
                    this._showToast(
                        _("Could not save this moment — the server returned an error."),
                        "error"
                    );
                    return false;
                });
        }

        const save = async () => {
            if (this._isOffline()) return saveOffline();
            // Cancel dispatch or interrupt an in-flight PUT on disconnect.
            const controller = new AbortController();
            const abortOnOffline = () => controller.abort();
            let timer;
            window.addEventListener("offline", abortOnOffline, { once: true });

            const body = { repoName, key: hashedKey, projectData, thumbnail, commitMessage };

            try {
                this._showToast(_("Saving this moment…"), "info");
                const send = async () => {
                    if (!destinationMatches()) {
                        return { success: false, error: "SAVE_REPOSITORY_CHANGED" };
                    }
                    if (controller.signal.aborted) return { skipped: true };
                    timer = setTimeout(() => controller.abort(), this.RequestTimeout);
                    const res = await fetch(`${this._BASE_URL}/edit`, {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(body),
                        signal: controller.signal
                    });

                    const reply = await server.readEditResponse(res);
                    if (reply.success) {
                        server
                            .refreshProjectGallery(repoName)
                            .catch(error =>
                                console.warn("[GitDropdownUI] Gallery refresh failed:", error)
                            );
                    }
                    return reply;
                };
                const result = await offlineManager.dispatchOnline(
                    projectId,
                    projectData,
                    commitMessage,
                    saveOrder,
                    send,
                    repoName
                );
                if (!result.success) {
                    if (result.error === "SAVE_REPOSITORY_CHANGED") return result;
                    if (result.error === "LOCAL_COPY_NOT_KEPT") {
                        this._showToast(
                            result.uncertain
                                ? _(
                                      "Upload status is unknown and no local copy was kept. Keep this tab open and save a local copy."
                                  )
                                : _(
                                      "The upload was not sent and no local copy was kept. Keep this tab open and save a local copy."
                                  ),
                            "error"
                        );
                        return false;
                    }
                    if (result.status === 401 || result.status === 403) {
                        this._showToast(
                            _("You don't have permission to save this project."),
                            "error"
                        );
                        return false;
                    }
                    throw new Error(result.error || `HTTP ${result.status}`);
                }
                if (result.offline) {
                    this._acknowledgeSave(projectId, savedHash, saveOrder);
                    if (result.cleanupPending)
                        this._showToast(
                            _(
                                "Saved locally. Retry status could not be stored. Keep this tab open and try saving again."
                            ),
                            "info"
                        );
                    else this._showDraftStatus(result.uncertain);
                    return true;
                }

                this._acknowledgeSave(projectId, savedHash, saveOrder);
                try {
                    gitStorage.removeItem(this._projectKey("mbGitCurrentSha", projectId));
                    gitStorage.removeItem(this._projectKey("mbGitCurrentDraftId", projectId));
                } catch (error) {
                    if (typeof ErrorHandler !== "undefined")
                        ErrorHandler.recoverable(error, { operation: "gitClearSavedRevision" });
                }
                if (result.cleanupPending)
                    this._showToast(
                        _(
                            "Saved online. Local sync status could not be saved. Keep this tab open and try saving again."
                        ),
                        "info"
                    );
                else this._showToast(_("Moment saved!") + " ✔", "success");
                this._prefetchCommits();
                return true;
            } catch (e) {
                // A failed intent write sent no PUT. Keep this queue slot until
                // the local draft attempt finishes, even if we are still online.
                if (e.beforeDispatch) return saveOffline();
                console.error("[GitDropdownUI] commit server error:", e);
                this._showToast(
                    _("Could not save this moment — the server returned an error."),
                    "error"
                );
                return false;
            } finally {
                clearTimeout(timer);
                window.removeEventListener("offline", abortOnOffline);
            }
        };
        const fallback = (error, receiptFlushFailed = false) => {
            if (
                !receiptFlushFailed &&
                error.message !== "ERROR_CONNECTION_FAILURE" &&
                error.message !== "missing_or_pending_key" &&
                !error.uncertain &&
                !this._isOffline()
            )
                throw error;
            return saveOffline();
        };
        const destinationMatches = () => {
            const projects = offlineManager.storage?.data?.Projects;
            return !projects || projects[projectId]?.GitRepoData?.repoName === repoName;
        };
        try {
            const result = await offlineManager.commitAfterPending(
                projectId,
                repoName,
                hashedKey,
                save,
                saveOrder,
                fallback,
                destinationMatches
            );
            if (result?.error === "SAVE_REPOSITORY_CHANGED") {
                this._showToast(
                    _("The project's repository changed. Reopen the project before saving."),
                    "error"
                );
                return false;
            }
            return result;
        } catch (error) {
            console.error("[GitDropdownUI] Pending saves could not sync:", error);
            this._showToast(
                _("Could not save this moment — the server returned an error."),
                "error"
            );
            return false;
        }
    }

    _showDraftStatus(paused) {
        this._showToast(
            paused
                ? _("Saved locally. The earlier online save is unconfirmed; syncing is paused.")
                : _("Saved offline ✔ — will sync when you reconnect."),
            paused ? "info" : "success"
        );
    }

    /**
     * Saves a commit as a local offline draft via the planet iframe bridge.
     * Called when the device is already offline (pre-check) or when the network
     * drops mid-commit (abort fallback). Never shows a network-error toast.
     *
     * @param {string} repoName
     * @param {string} hashedKey
     * @param {*}      projectData
     * @param {string} commitMessage
     * @param {string} [projectId] - The project the commit was started in
     */
    async _saveOfflineDraft(
        repoName,
        hashedKey,
        projectData,
        commitMessage,
        projectId,
        savedHash,
        saveOrder,
        reconcileBeforeRetry = false,
        server,
        onlineBridge = false,
        thumbnail
    ) {
        this._showToast(
            onlineBridge ? _("Saving this moment…") : _("Saving offline draft…"),
            "info"
        );

        const planetIframe = document.getElementById("planet-iframe");
        if (!server && (!planetIframe || !planetIframe.contentWindow)) {
            this._showToast(_("Could not save offline — planet frame unavailable."), "error");
            return false;
        }

        if (!server) projectId ||= gitStorage.getItem("mbGitCurrentProjectId") || undefined;
        const requestId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const reply = server
            ? new Promise((resolve, reject) => {
                  Promise.resolve(
                      server.commitProject(
                          projectId,
                          repoName,
                          hashedKey,
                          projectData,
                          commitMessage,
                          resolve,
                          true,
                          saveOrder,
                          reconcileBeforeRetry
                      )
                  ).catch(reject);
              })
            : this._waitForMessage("MB_OFFLINE_COMMIT_RESULT", this.RequestTimeout * 7, requestId);
        if (!server)
            planetIframe.contentWindow.postMessage(
                {
                    // Older Planet frames ignore the hold flag on the legacy message.
                    type: onlineBridge
                        ? "MB_ONLINE_COMMIT"
                        : reconcileBeforeRetry
                          ? "MB_OFFLINE_COMMIT_HELD"
                          : "MB_OFFLINE_COMMIT",
                    requestId,
                    // Pass the project ID so Planet.js can find the right project in IndexedDB.
                    // This covers the case where the project was created online and the iframe
                    // has been re-initialised since then (CurrentProject would be null otherwise).
                    projectId: projectId || null,
                    repoName,
                    hashedKey,
                    projectData,
                    commitMessage,
                    saveOrder,
                    ...(onlineBridge ? { thumbnail } : {})
                },
                window.location.origin
            );

        const slowWrite =
            server || !onlineBridge
                ? setTimeout(() => {
                      this._showToast(
                          _("Planet is still saving the draft. Later saves will wait for it."),
                          "info"
                      );
                  }, 10_000)
                : undefined;
        try {
            const result = await reply;
            if (result.success) {
                this._acknowledgeSave(projectId, savedHash, saveOrder);
                if (onlineBridge && !result.offline) {
                    try {
                        gitStorage.removeItem(this._projectKey("mbGitCurrentSha", projectId));
                        gitStorage.removeItem(this._projectKey("mbGitCurrentDraftId", projectId));
                    } catch (error) {
                        if (typeof ErrorHandler !== "undefined")
                            ErrorHandler.recoverable(error, { operation: "gitClearSavedRevision" });
                    }
                    if (result.cleanupPending) {
                        this._showToast(
                            _(
                                "Saved online. Local sync status could not be saved. Keep this tab open and try saving again."
                            ),
                            "info"
                        );
                    } else this._showToast(_("Moment saved!") + " ✔", "success");
                    this._prefetchCommits();
                    return true;
                }
                if (result.blockedUncertain) {
                    this._showDraftStatus(true);
                } else if (result.blockedStatus === 401 || result.blockedStatus === 403) {
                    this._showToast(
                        _(
                            "Saved locally. Sync is blocked because the repository rejected your permissions."
                        ),
                        "info"
                    );
                } else if (result.blockedStatus) {
                    this._showToast(
                        _(
                            "Saved locally. Sync is blocked until the earlier rejected save is resolved."
                        ),
                        "info"
                    );
                } else if (result.cleanupPending) {
                    this._showToast(
                        _(
                            "Saved locally. Retry status could not be stored. Keep this tab open and try saving again."
                        ),
                        "info"
                    );
                } else {
                    this._showDraftStatus(
                        result.uncertain ||
                            reconcileBeforeRetry ||
                            server?.offlineManager?.hasUnconfirmedWrite?.(projectId)
                    );
                }
                return true;
            } else if (result.error === "LOCAL_COPY_NOT_KEPT") {
                this._showToast(
                    result.uncertain
                        ? _(
                              "Upload status is unknown and no local copy was kept. Keep this tab open and save a local copy."
                          )
                        : _(
                              "The upload was not sent and no local copy was kept. Keep this tab open and save a local copy."
                          ),
                    "error"
                );
            } else if (result.status === 401 || result.status === 403) {
                this._showToast(_("You don't have permission to save this project."), "error");
            } else if (result.error === "SAVE_REPOSITORY_CHANGED") {
                this._showToast(
                    _("The project's repository changed. Reopen the project before saving."),
                    "error"
                );
            } else if (result.error === "OFFLINE_MANAGER_NOT_INITIALISED") {
                this._showToast(
                    _("Project syncing is unavailable. Reopen Music Blocks and try saving again."),
                    "error"
                );
            } else if (result.error === "PROJECT_MISSING") {
                this._showToast(_("The project is no longer available to save."), "error");
            } else if (result.error === "OFFLINE_DRAFT_CAP_REACHED") {
                this._showToast(
                    _("You've reached 5 offline saves. Connect to the internet to sync first."),
                    "error"
                );
            } else if (result.error === "NO_REPO_WHILE_OFFLINE") {
                this._showToast(
                    _(
                        "Start tracking your project first (while online), then you can save offline."
                    ),
                    "error"
                );
            } else {
                this._showToast(
                    _("Offline save failed — %s").replace(
                        /%s/g,
                        () => result.error || _("unknown error")
                    ),
                    "error"
                );
            }
        } catch (e) {
            console.error("[GitDropdownUI] offline commit failed:", e);
            this._showToast(
                reconcileBeforeRetry
                    ? _(
                          "Upload status is unknown and no local copy was confirmed. Keep this tab open and save a local copy."
                      )
                    : server
                      ? _("Could not save the draft locally. Please try again.")
                      : onlineBridge
                        ? _(
                              "Planet has not confirmed the save yet. Check the project's history before saving again."
                          )
                        : _("Offline save timed out — please try again."),
                "error"
            );
        } finally {
            clearTimeout(slowWrite);
        }
        return false;
    }

    async _showHistoryPanel() {
        const repoName = this._getRepoName();
        if (!repoName) {
            await window.MBDialog.alert(
                _('Start tracking your project first by clicking "Track my project".'),
                _("Not Tracking Yet")
            );
            return;
        }

        // If no prefetch has been started for this repo, start one now
        if (!this._prefetchPromise || this._prefetchRepo !== repoName) {
            this._prefetchCommits();
        }

        let liveCommits = [];
        let isOfflineHistory = false;

        try {
            // Await the background prefetch (instant if already done)
            const preloaded = await this._prefetchPromise;
            if (!preloaded) throw new Error("Prefetch failed");
            liveCommits = preloaded;
        } catch (e) {
            console.error("[GitDropdownUI] commitHistory prefetch failed, trying local cache:", e);
            this._prefetchPromise = null;
            isOfflineHistory = true;
        }

        // ── Always fetch local pending drafts and merge them in ──────────────
        // Even when online, a student may have offline drafts awaiting sync.
        // Pending commits appear at the TOP of the timeline with a special badge.
        let pendingCommits = [];
        const planetIframe = document.getElementById("planet-iframe");
        if (planetIframe && planetIframe.contentWindow) {
            try {
                planetIframe.contentWindow.postMessage({ type: "MB_GET_LOCAL_HISTORY" }, "*");
                const result = await this._waitForMessage("MB_LOCAL_HISTORY_RESULT", 5000);
                if (result.data && result.data.length > 0) {
                    // Only include pending (not-yet-synced) drafts — synced ones are
                    // already in the live GitHub history as real commits.
                    pendingCommits = result.data
                        .filter(c => c.status === "pending" || c.status === "pending-repo")
                        .map(c => ({
                            sha: c.sha || null,
                            message: c.message || _("Offline save"),
                            date: c.date || new Date().toISOString(),
                            draftId: c.draftId,
                            projectData: c.projectData || null,
                            _pending: true,
                            _pendingRepo: c.status === "pending-repo"
                        }));
                }
            } catch (_) {
                /* local history unavailable — non-fatal */
            }

            // If the live fetch failed, also grab cached synced commits as fallback
            if (isOfflineHistory) {
                try {
                    planetIframe.contentWindow.postMessage({ type: "MB_GET_LOCAL_HISTORY" }, "*");
                    const result2 = await this._waitForMessage("MB_LOCAL_HISTORY_RESULT", 5000);
                    if (result2.data && result2.data.length > 0) {
                        liveCommits = result2.data
                            .filter(c => c.status === "synced")
                            .map(c => ({
                                sha: c.sha || null,
                                message: c.message || _("Saved moment"),
                                date: c.date || new Date().toISOString(),
                                projectData: c.projectData || null
                            }));
                    }
                } catch (_) {
                    /* ignore */
                }
            }
        }

        // Merge: pending drafts first (newest first), then live GitHub commits
        const commits = [...pendingCommits, ...liveCommits];

        if (commits.length === 0) {
            if (isOfflineHistory && !repoName) {
                // Truly no registration at all — this shouldn't happen but guard it
                await window.MBDialog.alert(
                    _("You're offline. Connect to the network to view commits for this project."),
                    _("Network Connection Required")
                );
                return;
            }
            if (isOfflineHistory) {
                // Offline-created project with no drafts yet, OR an existing project
                // opened offline with no cached commits.
                // Either way, still show the panel — the origin flag is enough.
                this._renderHistoryPanel([], true);
                return;
            }
            // Online but genuinely empty — prompt the student to save
            await window.MBDialog.alert(
                _('No moments marked yet. Click "Mark this moment" to save your first one!'),
                _("No Saved Moments Yet")
            );
            return;
        }

        this._renderHistoryPanel(commits, isOfflineHistory);
    }

    _renderHistoryPanel(commits, isOffline = false) {
        this._closeHistoryPanel();
        this._historyPanelOpen = true;

        const container = document.getElementById("floatingWindows") || document.body;
        const cleanupFns = [];

        const close = () => this._closeHistoryPanel();
        this._historyPanelCleanup = () => cleanupFns.forEach(fn => fn());

        // ── overlay ──────────────────────────────────────────────────────────
        const overlay = document.createElement("div");
        overlay.className = "mb-dialog-overlay git-history-panel";
        overlay.style.cssText =
            "position:fixed;left:0;top:0;width:100vw;height:100vh;background:rgba(0,0,0,0.40);z-index:10000;";

        // ── outer frame ──────────────────────────────────────────────────────
        const frame = document.createElement("div");
        frame.className = "windowFrame git-history-panel git-tt-frame";
        frame.setAttribute("role", "dialog");
        frame.setAttribute("aria-modal", "true");
        frame.setAttribute("aria-label", _("Time Travel"));
        frame.style.cssText =
            "position:fixed;width:580px;max-width:94vw;max-height:88vh;" +
            "z-index:10001;display:flex;flex-direction:column;overflow:hidden;";

        // ── top bar ──────────────────────────────────────────────────────────
        const topBar = document.createElement("div");
        topBar.className = "wfTopBar git-tt-topbar";

        const closeBtn = document.createElement("button");
        closeBtn.className = "wftButton close";
        closeBtn.setAttribute("aria-label", _("Close"));
        closeBtn.textContent = "×";

        const titleWrap = document.createElement("div");
        titleWrap.className = "git-tt-title-wrap";

        const titleBadge = document.createElement("div");
        titleBadge.className = "git-tt-badge";
        // clock icon
        titleBadge.appendChild(
            this._parseSVG(`<svg viewBox="0 0 24 24" fill="none" width="22" height="22">
          <circle cx="12" cy="13" r="8" stroke="white" stroke-width="2"/>
          <path d="M12 9v4l3 2" stroke="white" stroke-width="2" stroke-linecap="round"/>
          <path d="M9 2c-2 .3-3.6 1.4-4.7 3" stroke="white" stroke-width="2" stroke-linecap="round"/>
          <path d="M15 2c2 .3 3.6 1.4 4.7 3" stroke="white" stroke-width="2" stroke-linecap="round"/>
        </svg>`)
        );

        const titleText = document.createElement("div");
        const titleH = document.createElement("span");
        titleH.className = "git-tt-title";
        titleH.textContent = _("Time Travel");
        const titleSub = document.createElement("span");
        titleSub.className = "git-tt-subtitle";
        titleSub.textContent = _("Every save, forever yours") + " ✦";
        titleText.appendChild(titleH);
        titleText.appendChild(titleSub);

        const remixCredit = this._remixCreditText();
        if (remixCredit) {
            const remixLine = document.createElement("span");
            remixLine.className = "git-tt-subtitle git-tt-remix";
            remixLine.textContent = remixCredit;
            titleText.appendChild(remixLine);
        }

        titleWrap.appendChild(titleBadge);
        titleWrap.appendChild(titleText);
        topBar.appendChild(titleWrap);
        topBar.appendChild(closeBtn);

        // ── no hint bar — removed per design ─────────────────────────────────

        // ── scrollable body with winding path ────────────────────────────────
        const body = document.createElement("div");
        body.className = "wfWinBody git-tt-body";

        const wrap = document.createElement("div");
        wrap.className = "git-tt-wrap";

        // Node colour cycle (skip index 0 which is "now" / yellow)
        const colours = ["c-green", "c-pink", "c-teal", "c-orange", "c-blue", "c-purple", "c-red"];

        // Musical Phosphor icons (cycle through them)
        const icons = [
            // guitar
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white"><path d="M249.66,46.34l-40-40a8,8,0,0,0-11.31,11.32L200.69,20,140.52,80.16C117.73,68.3,92.21,69.29,76.75,84.74a42.27,42.27,0,0,0-9.39,14.37A8.24,8.24,0,0,1,59.81,104c-14.59.49-27.26,5.72-36.65,15.11C11.08,131.22,6,148.6,8.74,168.07,11.4,186.7,21.07,205.15,36,220s33.34,24.56,52,27.22A71.13,71.13,0,0,0,98.1,248c15.32,0,28.83-5.23,38.76-15.16,9.39-9.39,14.62-22.06,15.11-36.65a8.24,8.24,0,0,1,4.92-7.55,42.12,42.12,0,0,0,14.37-9.39c15.45-15.46,16.44-41,4.58-63.77L236,55.31l2.34,2.34a8,8,0,1,0,11.32-11.31ZM160,167.93a26.12,26.12,0,0,1-8.95,5.83,24.24,24.24,0,0,0-15,21.89c-.36,10.46-4,19.41-10.43,25.88-8.44,8.43-21,11.95-35.36,9.89C75,229.25,59.73,221.19,47.27,208.73S26.75,181,24.58,165.81c-2-14.37,1.46-26.92,9.89-35.36C40.94,124,49.89,120.37,60.35,120h0a24.22,24.22,0,0,0,21.89-15,26.12,26.12,0,0,1,5.83-9c5.49-5.49,13-8.13,21.38-8.13a49.38,49.38,0,0,1,19.13,4.19L108.5,112.19a32,32,0,1,0,35.31,35.31l20.08-20.08C170.41,142.71,169.47,158.41,160,167.93Zm-10.4-61.48a72.9,72.9,0,0,1,5.93,6.75l-15.42,15.42a32.22,32.22,0,0,0-12.68-12.68l15.42-15.43A73,73,0,0,1,149.55,106.45ZM112,128a16,16,0,0,1,16,16h0a16,16,0,1,1-16-16Zm48.85-32.85a86.94,86.94,0,0,0-6.68-6L176,67.31,188.69,80l-21.83,21.82A86.94,86.94,0,0,0,160.86,95.14ZM200,68.68,187.32,56,212,31.31,224.69,44ZM93.66,194.33a8,8,0,0,1-11.31,11.32l-32-32a8,8,0,0,1,11.32-11.31Z"/></svg>`,
            // music-note
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white"><path d="M210.3,56.34l-80-24A8,8,0,0,0,120,40V148.26A48,48,0,1,0,136,184V98.75l69.7,20.91A8,8,0,0,0,216,112V64A8,8,0,0,0,210.3,56.34ZM88,216a32,32,0,1,1,32-32A32,32,0,0,1,88,216ZM200,101.25l-64-19.2V50.75L200,70Z"/></svg>`,
            // music-notes
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white"><path d="M212.92,17.69a8,8,0,0,0-6.86-1.45l-128,32A8,8,0,0,0,72,56V166.08A36,36,0,1,0,88,196V110.25l112-28v51.83A36,36,0,1,0,216,164V24A8,8,0,0,0,212.92,17.69ZM52,216a20,20,0,1,1,20-20A20,20,0,0,1,52,216ZM88,93.75V62.25l112-28v31.5ZM180,184a20,20,0,1,1,20-20A20,20,0,0,1,180,184Z"/></svg>`,
            // piano-keys
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white"><path d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM80,48h24v88H80Zm32,104a8,8,0,0,0,8-8V48h16v96a8,8,0,0,0,8,8h8v56H104V152Zm40-16V48h24v88ZM48,48H64v96a8,8,0,0,0,8,8H88v56H48ZM208,208H168V152h16a8,8,0,0,0,8-8V48h16V208Z"/></svg>`,
            // metronome
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white"><path d="M187.14,114.84l26.78-29.46a8,8,0,0,0-11.84-10.76l-20.55,22.6-17.2-54.07A15.94,15.94,0,0,0,149.08,32H106.91A15.94,15.94,0,0,0,91.66,43.15l-50.91,160A16,16,0,0,0,56,224H200a16,16,0,0,0,15.25-20.85ZM184.72,160H146.08l28.62-31.48ZM106.91,48h42.17l20,62.9L124.46,160H71.27ZM56,208l10.18-32H189.81L200,208Z"/></svg>`,
            // headphones
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white"><path d="M201.89,54.66A103.43,103.43,0,0,0,128.79,24H128A104,104,0,0,0,24,128v56a24,24,0,0,0,24,24H64a24,24,0,0,0,24-24V144a24,24,0,0,0-24-24H40.36A88,88,0,0,1,128,40h.67a87.71,87.71,0,0,1,87,80H192a24,24,0,0,0-24,24v40a24,24,0,0,0,24,24h16a24,24,0,0,0,24-24V128A103.41,103.41,0,0,0,201.89,54.66ZM64,136a8,8,0,0,1,8,8v40a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V136Zm152,48a8,8,0,0,1-8,8H192a8,8,0,0,1-8-8V144a8,8,0,0,1,8-8h24Z"/></svg>`,
            // speaker-high
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white"><path d="M155.51,24.81a8,8,0,0,0-8.42.88L77.25,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H77.25l69.84,54.31A8,8,0,0,0,160,224V32A8,8,0,0,0,155.51,24.81ZM32,96H72v64H32ZM144,207.64,88,164.09V91.91l56-43.55Zm54-106.08a40,40,0,0,1,0,52.88,8,8,0,0,1-12-10.58,24,24,0,0,0,0-31.72,8,8,0,0,1,12-10.58ZM248,128a79.9,79.9,0,0,1-20.37,53.34,8,8,0,0,1-11.92-10.67,64,64,0,0,0,0-85.33,8,8,0,1,1,11.92-10.67A79.83,79.83,0,0,1,248,128Z"/></svg>`
        ];

        // Filter out backend infrastructure commits — not meaningful to students.
        // The infra messages are always "Add metaData.json" and "Add projectData.json".
        const INFRA_PATTERN =
            /^(add (metadata|metaData|projectdata|projectData)\.json|update thumbnail\.png)$/i;

        // Capture the SHA/commit of the "Add metaData.json" commit to use as the project origin.
        // If not found (e.g. offline-created repo), fallback to the oldest commit in the list.
        const metaCommit = commits.find(c => /add metaData\.json/i.test(c.message));
        // The commit that first stored the project, used as the "before" of the oldest moment.
        const firstDataCommit = commits.find(c => /add projectData\.json/i.test(c.message)) || null;
        const changeTargets = [];
        // Visible commits: strip the two infra entries
        const visibleCommits = commits.filter(c => !INFRA_PATTERN.test(c.message));

        const originTarget =
            metaCommit ||
            (visibleCommits.length > 0 ? visibleCommits[visibleCommits.length - 1] : null);
        const originSha = metaCommit
            ? metaCommit.sha
            : originTarget && typeof originTarget === "object"
              ? originTarget.sha
              : originTarget;

        const currentSha = gitStorage.getItem(this._projectKey("mbGitCurrentSha"));
        const currentDraftId = gitStorage.getItem(this._projectKey("mbGitCurrentDraftId"));

        // Separate counter for non-now icon/colour assignment
        // so that each commit's icon stays stable regardless of which commit is "now".
        let iconIdx = 0;
        // Track whether any commit node is already "now" so the origin flag
        // doesn't also claim to be "now" (double Clear Changes bug).
        let anyCommitIsNow = false;

        visibleCommits.forEach((commit, idx) => {
            const isPending = !!commit._pending; // offline draft awaiting sync

            // isNow: which commit is the student currently at?
            // - For live commits: match by SHA
            // - For pending drafts: match by draftId
            // - Default (nothing stored): the very first (newest) commit is "now"
            let isNow;
            if (isPending) {
                isNow = currentDraftId
                    ? commit.draftId === currentDraftId
                    : !currentSha && idx === 0; // newest pending is default if nothing stored
            } else {
                isNow = currentSha ? commit.sha === currentSha : idx === 0;
            }
            const side = idx % 2 === 0 ? "right" : "left";
            if (isNow) anyCommitIsNow = true;

            const stop = document.createElement("div");
            stop.className = `git-tt-stop ${side}${isNow ? " now-stop" : ""}`;

            // ── Node colour ──────────────────────────────────────────────────
            let nodeColour;
            if (isPending)
                nodeColour = "c-pending"; // amber — awaiting sync
            else if (isNow) nodeColour = "c-now";
            else nodeColour = colours[iconIdx % colours.length];

            if (!isNow && !isPending) iconIdx++;

            const node = document.createElement("div");
            node.className = `git-tt-node ${nodeColour}${isNow ? " now" : ""}${isPending ? " pending-node" : ""}`;

            // ── Node icon ────────────────────────────────────────────────────
            if (isPending) {
                // Hourglass icon for pending commits
                node.appendChild(
                    this
                        ._parseSVG(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white" width="26" height="26">
                    <path d="M200,75.64V40a16,16,0,0,0-16-16H72A16,16,0,0,0,56,40V75.64a16.06,16.06,0,0,0,5.65,12.14L102.06,128,61.65,168.22A16.07,16.07,0,0,0,56,180.36V216a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V180.36a16.07,16.07,0,0,0-5.65-12.14L154.06,128l40.29-40.22A16.06,16.06,0,0,0,200,75.64ZM72,40H184V75.64L128,131.14,72,75.64ZM184,216H72V180.36L128,124.86l56,55.5Z"/>
                </svg>`)
                );
            } else if (isNow) {
                // Always the same Phosphor music-note for the active commit node
                node.appendChild(
                    this._parseSVG(
                        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="#5d4000" width="32" height="32"><path d="M210.3,56.34l-80-24A8,8,0,0,0,120,40V148.26A48,48,0,1,0,136,184V98.75l69.7,20.91A8,8,0,0,0,216,112V64A8,8,0,0,0,210.3,56.34ZM88,216a32,32,0,1,1,32-32A32,32,0,0,1,88,216ZM200,101.25l-64-19.2V50.75L200,70Z"/></svg>`
                    )
                );
            } else {
                node.appendChild(this._parseSVG(icons[iconIdx % icons.length]));
            }

            // YOU ARE HERE badge — added regardless of pending/live status
            if (isNow) {
                const badge = document.createElement("div");
                badge.className = "git-tt-you-here";
                badge.textContent = _("YOU ARE HERE");
                node.appendChild(badge);
            }

            // ── Text area ────────────────────────────────────────────────────
            const text = document.createElement("div");
            text.className = "git-tt-text";

            const msgEl = document.createElement("div");
            msgEl.className = "git-tt-msg";
            msgEl.textContent = commit.message;

            // "+4 blocks, new action: chorus", filled in once both versions are loaded
            const changesEl = document.createElement("div");
            changesEl.className = "git-tt-changes";
            changesEl.hidden = true;
            if (idx < this._MAX_CHANGE_SUMMARIES) {
                changeTargets.push({
                    el: changesEl,
                    commit,
                    previous: visibleCommits[idx + 1] || firstDataCommit
                });
            }

            const dateSpan = document.createElement("span");
            dateSpan.className = "git-tt-date-text";
            dateSpan.textContent = commit.date ? this._relativeTime(commit.date) : "";

            // ── Badges ───────────────────────────────────────────────────────
            if (isPending) {
                // "Sync Pending" amber pill — only badge on commit nodes
                const syncBadge = document.createElement("span");
                syncBadge.className = "git-tt-sync-pending-badge";
                syncBadge.appendChild(
                    this._parseSVG(
                        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"` +
                            ` stroke-linecap="round" stroke-linejoin="round" width="10" height="10">` +
                            `<path d="M1 4v6h6M23 20v-6h-6"/>` +
                            `<path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10M23 14l-4.64 4.36A9 9 0 0 1 3.51 15"/>` +
                            `</svg>`
                    )
                );
                syncBadge.appendChild(document.createTextNode(" " + _("Sync Pending")));
                msgEl.appendChild(syncBadge);
            } else if (idx - visibleCommits.filter(c => c._pending).length === 0) {
                // "Latest" badge on the first non-pending commit
                const latestBadge = document.createElement("span");
                latestBadge.className = "git-tt-latest-badge";
                latestBadge.textContent = _("Latest");
                msgEl.appendChild(latestBadge);
            }

            // ── Action buttons ───────────────────────────────────────────────
            const btnRow = document.createElement("div");
            btnRow.className = "git-tt-btn-row";

            if (isNow) {
                // "Undo my changes" — lets student discard unsaved edits and restore to this save
                const clearBtn = document.createElement("button");
                clearBtn.className = "git-tt-clear-btn";
                clearBtn.appendChild(
                    this._parseSVG(
                        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="11" height="11"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`
                    )
                );
                clearBtn.appendChild(document.createTextNode(" " + _("Undo my changes")));
                clearBtn.addEventListener("click", () => {
                    close();
                    this._clearChanges(commit, commit.message);
                });
                btnRow.appendChild(clearBtn);
            } else {
                const btn = document.createElement("button");
                btn.className = "git-tt-go-btn";
                btn.appendChild(
                    this._parseSVG(
                        `<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="11" height="11"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`
                    )
                );
                btn.appendChild(document.createTextNode(" " + _("Go back to this version")));
                btn.addEventListener("click", () => {
                    close();
                    this._confirmTimeTravel(commit, commit.message);
                });
                btnRow.appendChild(btn);
            }

            // Date sits in the button row — opacity 0 until hovered, no layout shift
            btnRow.appendChild(dateSpan);

            text.appendChild(msgEl);
            text.appendChild(changesEl);
            text.appendChild(btnRow);

            stop.appendChild(node);
            stop.appendChild(text);
            wrap.appendChild(stop);
        });

        this._changeSummaryPromise = this._fillChangeSummaries(changeTargets).then(() => {
            // A summary line makes its stop taller, so the path has to follow
            if (wrap.isConnected) requestAnimationFrame(() => this._drawTimeTravelPath(wrap));
        });

        // last stop — start flag (always shown; "Go back to this version" restores to origin)
        {
            // The origin is "now" only when no other commit node already claimed that position.
            // Without this guard, a project with 1 pending commit and no stored SHA/draftId
            // would show BOTH the pending commit AND the origin as "now" simultaneously.
            const isAtOrigin =
                !anyCommitIsNow &&
                (originSha
                    ? currentSha
                        ? currentSha === originSha
                        : visibleCommits.length === 0
                    : visibleCommits.length === 0 ||
                      (currentSha === null && visibleCommits.length === 1));

            // Detect if the repo itself is pending creation:
            // no live commits from GitHub AND we're offline means the GitHub
            // repo hasn't been created yet (offline-created project).
            const hasLiveCommits = visibleCommits.some(c => !c._pending && c.sha);
            const isRepoPending = isOffline && !hasLiveCommits;

            const flagStop = document.createElement("div");
            const flagSide = visibleCommits.length % 2 === 0 ? "right" : "left";
            flagStop.className = `git-tt-stop ${flagSide}${isAtOrigin ? " now-stop" : ""}`;

            const flagNode = document.createElement("div");
            if (isAtOrigin) {
                flagNode.className = "git-tt-node c-now now";
                flagNode.appendChild(
                    this._parseSVG(
                        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="#5d4000" width="32" height="32"><path d="M210.3,56.34l-80-24A8,8,0,0,0,120,40V148.26A48,48,0,1,0,136,184V98.75l69.7,20.91A8,8,0,0,0,216,112V64A8,8,0,0,0,210.3,56.34ZM88,216a32,32,0,1,1,32-32A32,32,0,0,1,88,216ZM200,101.25l-64-19.2V50.75L200,70Z"/></svg>`
                    )
                );
                const badge = document.createElement("div");
                badge.className = "git-tt-you-here";
                badge.textContent = _("YOU ARE HERE");
                flagNode.appendChild(badge);
            } else {
                flagNode.className = "git-tt-node c-grey";
                flagNode.appendChild(
                    this._parseSVG(
                        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="white" width="28" height="28"><path d="M42.76,50A8,8,0,0,0,40,56V224a8,8,0,0,0,16,0V179.77c26.79-21.16,49.87-9.75,76.45,3.41,16.4,8.11,34.06,16.85,53,16.85,13.93,0,28.54-4.75,43.82-18a8,8,0,0,0,2.76-6V56A8,8,0,0,0,218.76,50c-28,24.23-51.72,12.49-79.21-1.12C111.07,34.76,78.78,18.79,42.76,50ZM216,172.25c-26.79,21.16-49.87,9.74-76.45-3.41-25-12.35-52.81-26.13-83.55-8.4V59.79c26.79-21.16,49.87-9.75,76.45,3.4,25,12.35,52.82,26.13,83.55,8.4Z"/></svg>`
                    )
                );
            }

            const flagText = document.createElement("div");
            flagText.className = "git-tt-text";

            // "The very beginning" subtitle sits ABOVE the main text line —
            // must be a separate element, not nested inside flagMsgEl.
            const flagNote = document.createElement("div");
            flagNote.className = "git-tt-flag-note";
            flagNote.textContent = _("The very beginning");

            const flagMsgEl = document.createElement("div");
            flagMsgEl.className = "git-tt-msg";
            flagMsgEl.textContent = _("Where your project started") + " ✦";

            // Show "Setting Up Tracking" badge on the origin flag when the
            // project itself was created offline and the GitHub repo hasn't been created yet.
            if (isRepoPending) {
                const repoNote = document.createElement("span");
                repoNote.className = "git-tt-sync-pending-badge";
                repoNote.textContent = _("Setting Up Tracking");
                flagMsgEl.appendChild(repoNote);
            }

            const flagBtnRow = document.createElement("div");
            flagBtnRow.className = "git-tt-btn-row";
            if (isAtOrigin) {
                // Only show the Undo my changes button — no "your song right now" chip
                const clearOriginBtn = document.createElement("button");
                clearOriginBtn.className = "git-tt-clear-btn";
                clearOriginBtn.appendChild(
                    this._parseSVG(
                        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="11" height="11"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`
                    )
                );
                clearOriginBtn.appendChild(document.createTextNode(" " + _("Undo my changes")));
                clearOriginBtn.addEventListener("click", () => {
                    close();
                    this._clearChanges(originTarget || "origin", _("Start point"));
                });
                flagBtnRow.appendChild(clearOriginBtn);
            } else if (originTarget) {
                const flagBtn = document.createElement("button");
                flagBtn.className = "git-tt-go-btn";
                flagBtn.appendChild(
                    this._parseSVG(
                        `<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="11" height="11"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`
                    )
                );
                flagBtn.appendChild(document.createTextNode(" " + _("Go back to this version")));
                flagBtn.addEventListener("click", () => {
                    close();
                    this._confirmTimeTravel(originTarget, _("Start point"));
                });
                flagBtnRow.appendChild(flagBtn);
            }
            flagText.appendChild(flagNote);
            flagText.appendChild(flagMsgEl);
            flagText.appendChild(flagBtnRow);

            flagStop.appendChild(flagNode);
            flagStop.appendChild(flagText);
            wrap.appendChild(flagStop);
        }

        body.appendChild(wrap);

        frame.appendChild(topBar);
        // Offline banner — always shown when isOffline, tells student
        // how many more commits they can save before having to reconnect.
        if (isOffline) {
            const OFFLINE_CAP = 5;
            const pendingCount = commits.filter(c => c._pending).length;
            const remaining = Math.max(0, OFFLINE_CAP - pendingCount);
            const remainingText =
                remaining === 0
                    ? _("no more offline commits can be made")
                    : remaining === 1
                      ? _("1 more commit can be made")
                      : _("%s more commits can be made").replace(/%s/g, remaining);

            const banner = document.createElement("div");
            banner.style.cssText =
                "background:#92400e;color:#fff;font-size:12px;padding:6px 14px;" +
                "display:flex;align-items:center;gap:6px;border-bottom:1px solid #78350f;";
            banner.appendChild(
                this._parseSVG(
                    `<svg viewBox="0 0 24 24" fill="white" width="14" height="14" style="flex-shrink:0">` +
                        `<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>` +
                        `</svg>`
                )
            );
            banner.appendChild(
                document.createTextNode(
                    `${_("Showing locally saved drafts")} \u00a0·\u00a0 ${remainingText}`
                )
            );
            frame.appendChild(banner);
        }
        frame.appendChild(body);
        container.appendChild(overlay);
        container.appendChild(frame);

        requestAnimationFrame(() => {
            const w = frame.offsetWidth;
            const h = frame.offsetHeight;
            frame.style.left = `${Math.max((window.innerWidth - w) / 2, 8)}px`;
            frame.style.top = `${Math.max((window.innerHeight - h) / 2, 48)}px`;
            this._drawTimeTravelPath(wrap);
        });

        closeBtn.addEventListener("click", close);
        overlay.addEventListener("click", close);
        const escHandler = e => {
            if (e.key === "Escape") close();
        };
        document.addEventListener("keydown", escHandler, true);
        cleanupFns.push(() => document.removeEventListener("keydown", escHandler, true));
        cleanupFns.push(this._makeDraggable(frame, topBar));

        frame.tabIndex = -1;
        frame.focus();
    }

    _closeHistoryPanel() {
        this._historyPanelCleanup?.();
        this._historyPanelCleanup = null;
        this._historyPanelOpen = false;
        document.querySelectorAll(".git-history-panel").forEach(el => el.remove());
    }

    /** Centre a fixed-position frame in the viewport after layout. */
    _centerFrame(frame, offsetTop = 80) {
        requestAnimationFrame(() => {
            frame.style.left = `${Math.max((window.innerWidth - frame.offsetWidth) / 2, 8)}px`;
            frame.style.top = `${Math.max((window.innerHeight - frame.offsetHeight) / 2, offsetTop)}px`;
        });
    }

    /**
     * Build a standard MB-style modal shell (overlay + windowFrame + topBar + body/widget).
     * Returns { overlay, frame, body, widget, cleanup } where cleanup() removes everything
     * and fires any registered cleanupFns.
     *
     * @param {string} title       - title shown in wftTitle
     * @param {number} zBase       - z-index base (overlay = zBase, frame = zBase+1)
     */
    _buildSystemDialog(title, zBase = 10002) {
        document.querySelectorAll(".mb-system-dialog").forEach(el => el.remove());

        const container = document.getElementById("floatingWindows") || document.body;
        const cleanupFns = [];

        const overlay = document.createElement("div");
        overlay.className = "mb-dialog-overlay mb-system-dialog";
        overlay.style.cssText =
            `position:fixed;left:0;top:0;width:100vw;height:100vh;` +
            `background-color:var(--color-overlay-backdrop);z-index:${zBase};`;

        const frame = document.createElement("div");
        frame.className = "windowFrame mb-system-dialog git-system-dialog";
        frame.setAttribute("role", "dialog");
        frame.setAttribute("aria-modal", "true");
        frame.setAttribute("aria-label", title);
        frame.style.cssText =
            `position:fixed;min-width:320px;max-width:480px;z-index:${zBase + 1};` +
            "background-color:var(--color-widget-frame-bg);" +
            "border-color:var(--color-widget-frame-border);";

        const topBar = document.createElement("div");
        topBar.className = "wfTopBar";
        const closeBtn = document.createElement("div");
        closeBtn.className = "wftButton close";
        closeBtn.title = _("Cancel");
        const titleEl = document.createElement("div");
        titleEl.className = "wftTitle";
        titleEl.textContent = title;
        const spacer = document.createElement("div");
        spacer.style.width = "21px";
        topBar.appendChild(closeBtn);
        topBar.appendChild(titleEl);
        topBar.appendChild(spacer);

        const body = document.createElement("div");
        body.className = "wfWinBody";
        const widget = document.createElement("div");
        widget.className = "wfbWidget git-system-widget";
        widget.style.cssText =
            "padding:20px;display:flex;flex-direction:column;gap:16px;" +
            "background-color:var(--color-panel-bg);color:var(--color-text-primary);";
        body.appendChild(widget);

        frame.appendChild(topBar);
        frame.appendChild(body);
        container.appendChild(overlay);
        container.appendChild(frame);

        const cleanup = () => {
            cleanupFns.forEach(fn => fn());
            overlay.remove();
            frame.remove();
        };
        closeBtn.addEventListener("click", cleanup);
        overlay.addEventListener("click", cleanup);
        const escHandler = e => {
            if (e.key === "Escape") cleanup();
        };
        document.addEventListener("keydown", escHandler, true);
        cleanupFns.push(() => document.removeEventListener("keydown", escHandler, true));
        cleanupFns.push(this._makeDraggable(frame, topBar));

        frame.tabIndex = -1;
        frame.focus();

        return { overlay, frame, topBar, widget, cleanup, cleanupFns };
    }

    /**
     * After the stops are in the DOM, measure each node's centre position
     * and draw a smooth bezier dashed path through them as an SVG overlay.
     */
    _drawTimeTravelPath(wrap) {
        const nodes = [...wrap.querySelectorAll(".git-tt-node")];
        if (nodes.length < 2) return;

        const wrapRect = wrap.getBoundingClientRect();
        const wrapWidth = wrapRect.width;
        const halfW = wrapWidth / 2;

        // The path flows through the TEXT/BUTTON zone of each stop — NOT the node icon.
        // Right-side stop (node on far right ~92%): path aims at x ≈ 72% → text area
        // Left-side  stop (node on far left  ~8%): path aims at x ≈ 28% → text area
        // This keeps the node circles as edge decorations the path passes *near*,
        // while the dashed line flows smoothly through the content region.
        // Each curve runs in the gap between two stops, from the bottom of one
        // stop to the top of the next, so it never crosses a title or button.
        const pts = nodes.map(n => {
            const r = n.getBoundingClientRect();
            const cx = r.left - wrapRect.left + r.width / 2;
            const stop = n.closest(".git-tt-stop") || n;
            const s = stop.getBoundingClientRect();
            const tx =
                cx > halfW
                    ? wrapWidth * 0.72 // right-side stop → aim into left-of-node text area
                    : wrapWidth * 0.28; // left-side  stop → aim into right-of-node text area
            return { x: tx, top: s.top - wrapRect.top, bottom: s.bottom - wrapRect.top };
        });

        const svgH = pts[pts.length - 1].bottom + 56;
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.style.cssText =
            `position:absolute;top:0;left:0;width:100%;height:${svgH}px;` +
            "pointer-events:none;z-index:0;overflow:visible;";

        // Smooth S-curve with vertical tangents at both ends:
        //   cp1 = (src.x,  midY)  → path leaves the stop heading straight DOWN
        //   cp2 = (dst.x,  midY)  → path arrives at the next stop heading straight DOWN
        // The cross-over happens at midY — no U-turns, no tight turns, perfectly fluid.
        let d = "";
        for (let i = 1; i < pts.length; i++) {
            const p = pts[i - 1];
            const c = pts[i];
            const midY = (p.bottom + c.top) / 2;
            d += `M ${p.x} ${p.bottom} C ${p.x} ${midY}  ${c.x} ${midY}  ${c.x} ${c.top} `;
        }

        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "#90caf9");
        path.setAttribute("stroke-width", "5");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-dasharray", "4 22");
        svg.appendChild(path);

        svg.classList.add("git-tt-path");
        wrap.querySelectorAll(":scope > .git-tt-path").forEach(old => old.remove());
        wrap.insertBefore(svg, wrap.firstChild);
    }

    async _confirmTimeTravel(commitTarget, commitMessage) {
        if (this.activity?.blocks?.isLoading?.()) {
            this._showToast(_("Please wait for the project to finish loading…"), "info");
            return;
        }
        const isDirty = this._hasUnsavedChanges();

        if (!isDirty) {
            const expectedHash = this._currentWorkspaceHash();
            await this._restoreCommit(commitTarget, commitMessage, { expectedHash });
            return;
        }

        this._promptUnsavedGuard(commitTarget, commitMessage);
    }

    _promptUnsavedGuard(commitTarget, commitMessage) {
        const shownHash = this._currentWorkspaceHash();
        const commitProjectId = this._getProjectGitData()?.projectId;
        const commitRepoName = this._getRepoName();
        const commitHashedKey = this._getHashedKey();
        this._showUnsavedGuard(
            async () => {
                let restoreOptions = {
                    expectedHash: shownHash,
                    projectId: commitProjectId,
                    repoName: commitRepoName
                };
                if (commitRepoName) {
                    const defaultMsg = this._defaultCommitMessage();
                    const msg = await window.MBDialog.prompt({
                        title: _("Mark This Moment"),
                        message: _(
                            "What did you change or add? Saving a moment before you time travel."
                        ),
                        defaultValue: defaultMsg,
                        okText: _("Mark & Go Back"),
                        cancelText: _("Cancel")
                    });
                    if (msg === null) return;
                    if (!this._isOpenProject(commitProjectId)) {
                        this._showToast(
                            _("Could not travel back to that version. Try again."),
                            "error"
                        );
                        return;
                    }
                    if (this.activity?.blocks?.isLoading?.()) {
                        this._showToast(
                            _("Please wait for the project to finish loading…"),
                            "info"
                        );
                        return;
                    }
                    const snapshot = this._captureWorkspace();
                    const saved = await this._doCommit(
                        commitRepoName,
                        commitHashedKey,
                        msg.trim() || defaultMsg,
                        snapshot
                    );
                    if (!saved) return;
                    restoreOptions.expectedHash = this._dirtyCheckHash(snapshot.exported);
                }
                await this._restoreCommit(commitTarget, commitMessage, restoreOptions);
            },
            async () => {
                await this._restoreCommit(commitTarget, commitMessage, {
                    expectedHash: shownHash,
                    projectId: commitProjectId,
                    repoName: commitRepoName
                });
            }
        );
    }

    async _clearChanges(commitTarget, commitMessage) {
        if (this.activity?.blocks?.isLoading?.()) {
            this._showToast(_("Please wait for the project to finish loading…"), "info");
            return;
        }
        const { frame, widget, cleanup } = this._buildSystemDialog(_("Undo Your Changes"));
        this._centerFrame(frame);

        const msgEl = document.createElement("p");
        msgEl.style.margin = "0";
        // Use a friendly label — never expose raw git commit messages like "Add metaData.json"
        const displayLabel = /add (metadata|metaData|projectdata|projectData)\.json/i.test(
            commitMessage
        )
            ? _("Start point")
            : commitMessage;
        msgEl.textContent = _(
            'This will undo your recent changes and take you back to "%s". Do you want to mark this moment first?'
        ).replace(/%s/g, () => displayLabel);

        const actions = document.createElement("div");
        actions.style.cssText = "display:flex;flex-direction:column;gap:10px;";

        const mkBtn = (cls, text) => {
            const b = document.createElement("button");
            b.className = cls;
            b.textContent = text;
            b.style.cssText = "width:100%;text-align:left;";
            return b;
        };
        const btnSave = mkBtn("confirm-button", _("Mark a moment first, then go back"));
        const btnDiscard = mkBtn(
            "cancel-button git-guard-discard-btn",
            _("Discard changes — I don't need them")
        );
        const btnCancel = mkBtn("cancel-button", _("Keep editing"));

        btnCancel.addEventListener("click", cleanup);

        const shownHash = this._currentWorkspaceHash();
        const commitProjectId = this._getProjectGitData()?.projectId;
        const commitRepoName = this._getRepoName();
        const commitHashedKey = this._getHashedKey();

        btnSave.addEventListener("click", async () => {
            cleanup();
            let restoreOptions = {
                expectedHash: shownHash,
                projectId: commitProjectId,
                repoName: commitRepoName
            };
            if (commitRepoName) {
                const defaultMsg = this._defaultCommitMessage();
                const userMsg = await window.MBDialog.prompt({
                    title: _("Mark This Moment"),
                    message: _("Describe your changes before going back:"),
                    defaultValue: defaultMsg,
                    okText: _("Mark & Go Back"),
                    cancelText: _("Cancel")
                });
                if (userMsg === null) return;
                if (!this._isOpenProject(commitProjectId)) {
                    this._showToast(
                        _("Could not travel back to that version. Try again."),
                        "error"
                    );
                    return;
                }
                if (this.activity?.blocks?.isLoading?.()) {
                    this._showToast(_("Please wait for the project to finish loading…"), "info");
                    return;
                }
                const snapshot = this._captureWorkspace();
                const saved = await this._doCommit(
                    commitRepoName,
                    commitHashedKey,
                    userMsg.trim() || defaultMsg,
                    snapshot
                );
                if (!saved) return;
                restoreOptions.expectedHash = this._dirtyCheckHash(snapshot.exported);
            }
            await this._restoreCommit(commitTarget, commitMessage, restoreOptions);
        });

        btnDiscard.addEventListener("click", async () => {
            cleanup();
            await this._restoreCommit(commitTarget, commitMessage, {
                expectedHash: shownHash,
                projectId: commitProjectId,
                repoName: commitRepoName
            });
        });

        actions.appendChild(btnSave);
        actions.appendChild(btnDiscard);
        actions.appendChild(btnCancel);
        widget.appendChild(msgEl);
        widget.appendChild(actions);
    }

    /**
     * Resolves the Blocks constructor so Git preflight reuses the loader's
     * shared record-classification, index-range, and cycle checks.
     *
     * @returns {Function|null} The Blocks class, or null if unavailable.
     */
    _getBlocksClass() {
        if (
            this.activity &&
            this.activity.blocks &&
            this.activity.blocks.constructor &&
            typeof this.activity.blocks.constructor.hasCycle === "function"
        ) {
            return this.activity.blocks.constructor;
        }
        return typeof Blocks !== "undefined"
            ? Blocks
            : typeof window !== "undefined" && window.Blocks
              ? window.Blocks
              : typeof module !== "undefined" && module.exports && typeof require === "function"
                ? require("./blocks")
                : null;
    }

    /**
     * Delegates circular-connection detection to the block loader's Blocks.hasCycle().
     *
     * @param {Array} blockObjs - Validated loadable block tuples.
     * @param {Object} [options] - Optional cycle-check flags.
     * @returns {boolean} True when circular connections are detected.
     */
    _hasBlockCycle(blockObjs, options) {
        if (
            this.activity &&
            this.activity.blocks &&
            typeof this.activity.blocks.hasCycle === "function"
        ) {
            return this.activity.blocks.hasCycle(blockObjs, options);
        }
        const BlocksClass = this._getBlocksClass();
        if (BlocksClass && typeof BlocksClass.hasCycle === "function") {
            return BlocksClass.hasCycle(blockObjs, options);
        }
        return false;
    }

    /**
     * Validates that a parsed project payload matches the block-list array
     * shape expected by blocks.loadNewBlocks(), has valid dock-target indices,
     * and contains no circular connections before tearing down the workspace.
     * Uses the loader's shared legacy metadata / playbackQueue classification
     * so malformed records after a valid block are rejected instead of stripped.
     *
     * @param {*} data - Parsed project payload.
     * @returns {boolean} True when data is valid for blocks.loadNewBlocks().
     */
    _isValidProjectData(data) {
        if (!Array.isArray(data)) {
            return false;
        }
        for (let i = 0; i < data.length; i++) {
            if (!Array.isArray(data[i]) || data[i].length < 2) {
                return false;
            }
        }
        if (data.length === 0) {
            return true;
        }

        const BlocksClass = this._getBlocksClass();
        const isPlaybackQueue = entry =>
            BlocksClass && typeof BlocksClass.isPlaybackQueueEntry === "function"
                ? BlocksClass.isPlaybackQueueEntry(entry)
                : Array.isArray(entry) &&
                  entry.length >= 3 &&
                  typeof entry[1] === "number" &&
                  Array.isArray(entry[2]);
        const isLegacyMetadata = entry =>
            BlocksClass && typeof BlocksClass.isLegacyMetadataEntry === "function"
                ? BlocksClass.isLegacyMetadataEntry(entry)
                : Array.isArray(entry) &&
                  entry.length >= 5 &&
                  (Array.isArray(entry[1]) ? entry[1][0] : entry[1]) === "_saved_font_scale" &&
                  (typeof entry[4] !== "object" || entry[4] === null);

        let end = data.length;
        for (let i = 0; i < end; i++) {
            if (isPlaybackQueue(data[i])) {
                for (let j = i; j < end; j++) {
                    if (!isPlaybackQueue(data[j]) && !isLegacyMetadata(data[j])) {
                        return false;
                    }
                }
                end = i;
                break;
            }
        }
        while (end > 0 && isLegacyMetadata(data[end - 1])) {
            end--;
        }
        if (end === 0) {
            return false;
        }
        for (let i = 0; i < end; i++) {
            if (!Array.isArray(data[i][4])) {
                return false;
            }
        }
        const retained = data.slice(0, end);
        if (
            BlocksClass &&
            typeof BlocksClass.findIncompleteLegacyRecord === "function" &&
            BlocksClass.findIncompleteLegacyRecord(retained) !== null
        ) {
            return false;
        }
        if (
            BlocksClass &&
            typeof BlocksClass.findOutOfRangeConnection === "function" &&
            BlocksClass.findOutOfRangeConnection(retained, { ignoreRepairedParents: true }) !== null
        ) {
            return false;
        }
        if (this._hasBlockCycle(retained, { ignoreRepairedParents: true })) {
            return false;
        }
        return true;
    }

    async _restoreCommit(commitTarget, commitMessage, options = {}) {
        const hasProjectId = Object.prototype.hasOwnProperty.call(options, "projectId");
        const { expectedHash = null, repoName = this._getRepoName() } = options;
        const projectId = hasProjectId ? options.projectId : this._getProjectGitData()?.projectId;
        if (!this._isOpenProject(projectId)) {
            this._showToast(_("Could not travel back to that version. Try again."), "error");
            return;
        }
        const restoreId = ++this._pendingRestoreId;
        let sha = null;
        let message = commitMessage;
        let projectData = null;

        if (typeof commitTarget === "object" && commitTarget !== null) {
            sha = commitTarget.sha || null;
            message = commitTarget.message || commitMessage;
            projectData = commitTarget.projectData || null;
        } else {
            sha = commitTarget;
        }

        try {
            this._showToast(_("Travelling back in time…"), "info");
            const draftId =
                typeof commitTarget === "object" && commitTarget !== null
                    ? commitTarget.draftId || null
                    : null;

            // If projectData is not already present, attempt to fetch it
            if (!projectData) {
                if (sha && !this._isOffline()) {
                    const res = await fetch(
                        `${this._BASE_URL}/getProjectDataAtCommit?repoName=${encodeURIComponent(repoName)}&sha=${encodeURIComponent(sha)}`
                    );
                    if (res.ok) {
                        projectData = await res.json();
                    }
                }

                // Fallback: Query planet iframe for local history draft data if online fetch failed or offline
                if (!projectData) {
                    const planetIframe = document.getElementById("planet-iframe");
                    if (planetIframe && planetIframe.contentWindow) {
                        planetIframe.contentWindow.postMessage(
                            { type: "MB_GET_LOCAL_HISTORY" },
                            "*"
                        );
                        const result = await this._waitForMessage("MB_LOCAL_HISTORY_RESULT", 5000);
                        const match = (result.data || []).find(c => {
                            if (sha) return c.sha === sha;
                            if (draftId) return c.draftId === draftId;
                            return false;
                        });
                        if (match && match.projectData) {
                            projectData = match.projectData;
                        }
                    }
                }
            }

            if (restoreId !== this._pendingRestoreId || !this._isOpenProject(projectId)) return;

            if (!projectData) throw new Error("Could not find project data for this saved moment.");

            const parsedProjectData =
                typeof projectData === "string" ? JSON.parse(projectData) : projectData;
            if (!this._isValidProjectData(parsedProjectData)) {
                throw new Error("Could not find valid project data for this saved moment.");
            }

            const hasUnapprovedChanges = () => {
                if (!expectedHash) return false;
                try {
                    const currentData = this.activity.prepareExport();
                    return (
                        Boolean(currentData) &&
                        !this._hashMatchesBaseline(currentData, expectedHash)
                    );
                } catch (e) {
                    return false;
                }
            };
            const startArgs = { restoreId, projectId, sha, draftId, message, parsedProjectData };
            const waitForIdle = () => {
                if (typeof this.activity.blocks.runAfterLoad !== "function") {
                    this._showToast(_("Please wait for the project to finish loading…"), "info");
                    return;
                }
                // Defer re-entry after a load failure so Blocks can start any
                // queued load before we re-check isLoading() and start the restore.
                const onWaitFailed = () => {
                    if (restoreId !== this._pendingRestoreId || !this._isOpenProject(projectId)) {
                        return;
                    }
                    setTimeout(startOrPrompt, 0);
                };
                this.activity.blocks.runAfterLoad(startOrPrompt, onWaitFailed);
            };
            const startOrPrompt = () => {
                if (restoreId !== this._pendingRestoreId || !this._isOpenProject(projectId)) {
                    return;
                }
                if (this.activity?.blocks?.isLoading?.()) {
                    waitForIdle();
                    return;
                }
                if (hasUnapprovedChanges()) {
                    this._promptUnsavedGuard(commitTarget, commitMessage);
                    return;
                }
                this._startRestoreLoad(startArgs);
            };
            startOrPrompt();
        } catch (e) {
            if (restoreId !== this._pendingRestoreId || !this._isOpenProject(projectId)) return;
            console.error("[GitDropdownUI] restoreCommit error:", e);
            this._showToast(_("Could not travel back to that version. Try again."), "error");
        }
    }

    _startRestoreLoad({ restoreId, projectId, sha, draftId, message, parsedProjectData }) {
        // Claim ownership only once a validated replacement actually clears the workspace.
        this._activeRestoreOwnerId = restoreId;

        let settled = false;
        const isCurrentRestore = () =>
            !settled && restoreId === this._activeRestoreOwnerId && this._isOpenProject(projectId);
        const finalizeRestore = () => {
            if (!isCurrentRestore()) return;
            settled = true;
            this._recordBaselineHash(projectId);

            if (draftId) {
                // Pending offline draft — track by draftId, clear any SHA
                gitStorage.setItem(this._projectKey("mbGitCurrentDraftId", projectId), draftId);
                gitStorage.removeItem(this._projectKey("mbGitCurrentSha", projectId));
            } else if (sha) {
                // Live GitHub commit — track by SHA, clear any draftId
                gitStorage.setItem(this._projectKey("mbGitCurrentSha", projectId), sha);
                gitStorage.removeItem(this._projectKey("mbGitCurrentDraftId", projectId));
            } else {
                gitStorage.removeItem(this._projectKey("mbGitCurrentSha", projectId));
                gitStorage.removeItem(this._projectKey("mbGitCurrentDraftId", projectId));
            }

            const displayLabel = /add (metadata|metaData|projectdata|projectData)\.json/i.test(
                message
            )
                ? _("Start point")
                : message;
            this._showToast(
                _('Traveled back to: "%s"').replace(/%s/g, () => displayLabel) + " ✔",
                "success"
            );
        };
        const failRestore = err => {
            if (!isCurrentRestore()) return;
            settled = true;
            console.error("[GitDropdownUI] restoreCommit error:", err);
            this._showToast(_("Could not travel back to that version. Try again."), "error");
        };

        const hasPubsub =
            typeof pubsub !== "undefined" &&
            pubsub &&
            typeof pubsub.on === "function" &&
            typeof pubsub.off === "function";
        let loadToken = null;
        let syncFinishedToken = null;
        let syncFailed = null;
        let inLoadCall = true;
        const stopWatching = () => {
            if (hasPubsub) {
                pubsub.off("finishedLoading", onSucceeded);
                pubsub.off("loadFailed", onFailed);
            }
        };
        const onSucceeded = payload => {
            const token = payload?.token;
            if (inLoadCall) {
                syncFinishedToken = token;
                return;
            }
            if (loadToken !== null && token !== loadToken) return;
            stopWatching();
            finalizeRestore();
        };
        const onFailed = payload => {
            const token = payload?.token;
            const error = payload?.error || new Error("loadNewBlocks failed");
            if (inLoadCall) {
                syncFailed = { token, error };
                return;
            }
            if (loadToken !== null && token !== loadToken) return;
            stopWatching();
            failRestore(error);
        };

        this.activity.sendAllToTrash(false, true);
        if (hasPubsub) {
            pubsub.on("finishedLoading", onSucceeded);
            pubsub.on("loadFailed", onFailed);
        }
        try {
            loadToken = this.activity.blocks.loadNewBlocks(parsedProjectData);
        } catch (e) {
            stopWatching();
            failRestore(e);
            return;
        } finally {
            inLoadCall = false;
        }

        if (
            syncFinishedToken !== null &&
            (loadToken === undefined || syncFinishedToken === loadToken)
        ) {
            stopWatching();
            finalizeRestore();
        } else if (
            syncFailed !== null &&
            (loadToken === undefined || syncFailed.token === loadToken)
        ) {
            stopWatching();
            failRestore(syncFailed.error);
        } else if (loadToken === undefined) {
            stopWatching();
            finalizeRestore();
        }
    }

    _showUnsavedGuard(onSaveFirst, onJustGoBack) {
        const { frame, widget, cleanup } = this._buildSystemDialog(_("You Have Unsaved Changes"));
        this._centerFrame(frame);

        const msg = document.createElement("p");
        msg.style.margin = "0";
        msg.textContent = _(
            "Going back will replace what you are working on right now. What would you like to do?"
        );

        const actions = document.createElement("div");
        actions.style.cssText = "display:flex;flex-direction:column;gap:10px;";

        const mkBtn = (cls, text) => {
            const b = document.createElement("button");
            b.className = cls;
            b.textContent = text;
            b.style.cssText = "width:100%;text-align:left;";
            return b;
        };
        const btnSave = mkBtn("confirm-button", _("Mark a moment first, then go back"));
        const btnGoBack = mkBtn(
            "cancel-button git-guard-discard-btn",
            _("Go back without saving changes")
        );
        const btnCancel = mkBtn("cancel-button", _("Keep editing"));

        btnCancel.addEventListener("click", cleanup);
        btnSave.addEventListener("click", () => {
            cleanup();
            onSaveFirst();
        });
        btnGoBack.addEventListener("click", () => {
            cleanup();
            onJustGoBack();
        });

        actions.appendChild(btnSave);
        actions.appendChild(btnGoBack);
        actions.appendChild(btnCancel);
        widget.appendChild(msg);
        widget.appendChild(actions);
    }

    /**
     * Fills in the "what changed" line of each saved moment. Runs after the
     * panel is shown, so a slow or failed fetch never holds the panel up;
     * a moment whose versions can't be loaded just shows no line.
     *
     * @param {Array<{el: HTMLElement, commit: object, previous: object}>} targets
     * @returns {Promise<void>}
     */
    async _fillChangeSummaries(targets) {
        await Promise.all(
            targets.map(async ({ el, commit, previous }) => {
                if (!previous) return;
                const [after, before] = await Promise.all([
                    this._loadCommitData(commit),
                    this._loadCommitData(previous)
                ]);
                if (!after || !before || !el.isConnected) return;
                const summary = this._changeSummaryText(this._diffProjects(before, after));
                el.textContent = summary;
                el.hidden = !summary;
            })
        );
    }

    /**
     * Returns the project blocks saved at a moment, or null when they can't
     * be loaded. Drafts and cached moments carry their data; synced moments
     * are fetched once per sha and kept for the session.
     *
     * @param {object} commit
     * @returns {Promise<Array|null>}
     */
    async _loadCommitData(commit) {
        if (!commit) return null;
        if (commit.projectData) return this._parseProjectData(commit.projectData);

        const sha = commit.sha;
        if (!sha) return null;
        // Versions loaded earlier still work offline
        if (this._commitDataCache.has(sha)) return this._commitDataCache.get(sha);
        if (this._isOffline() || typeof fetch !== "function") return null;

        const repoName = this._getRepoName();
        const request = fetch(
            `${this._BASE_URL}/getProjectDataAtCommit?repoName=${encodeURIComponent(repoName)}&sha=${encodeURIComponent(sha)}`
        )
            .then(res => (res.ok ? res.json() : null))
            .then(data => this._parseProjectData(data))
            .catch(() => null)
            .then(blocks => {
                // Don't keep a failure, so the next open can try again
                if (!blocks) this._commitDataCache.delete(sha);
                return blocks;
            });
        this._commitDataCache.set(sha, request);
        return request;
    }

    _parseProjectData(data) {
        let blocks = data;
        if (typeof blocks === "string") {
            try {
                blocks = JSON.parse(blocks);
            } catch (e) {
                return null;
            }
        }
        if (!Array.isArray(blocks)) return null;
        // Something like [null] or [[0, null]] isn't a project, and comparing it
        // would show a false change
        const hasName = block => {
            if (!Array.isArray(block) || block.length < 2) return false;
            const name = Array.isArray(block[1]) ? block[1][0] : block[1];
            return typeof name === "string" && name !== "";
        };
        return blocks.some(hasName) ? blocks : null;
    }

    /**
     * Counts the blocks in a saved project by name and lists its action names.
     * Also builds a signature of each stack, with every block's saved values
     * and what's plugged into it in order, so edits that keep the same blocks
     * (like a new pitch, or 1/4 turned into 4/1) still show up. Positions
     * aren't part of it, since moving blocks around changes nothing.
     *
     * @param {Array} blocks  saved project, one [id, name, x, y, connections] per block
     * @returns {{counts: Map<string, number>, actions: Set<string>, signature: string}}
     */
    _summarizeProject(blocks) {
        const counts = new Map();
        const actions = new Set();
        const byId = new Map();
        for (const block of blocks) {
            if (Array.isArray(block)) byId.set(block[0], block);
        }

        const nameOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);
        const valueOf = block => {
            const value = Array.isArray(block[1]) ? block[1][1] : null;
            return value && typeof value === "object" ? value.value : value;
        };
        const argsOf = block => {
            const args = Array.isArray(block[1]) ? block[1][1] : null;
            if (!args || typeof args !== "object") return args ?? null;
            const name = nameOf(block);
            const turtle = name === "start" || name === "drum";
            const kept = {};
            for (const key of Object.keys(args).sort()) {
                if (key === "collapsed" || (turtle && this._TURTLE_STATE.has(key))) continue;
                kept[key] = args[key];
            }
            return kept;
        };

        // Each block with what's connected below it, in slot order. Hidden
        // blocks are skipped but what hangs off them is kept.
        const seen = new Set();
        const describe = id => {
            const block = byId.get(id);
            if (!block || seen.has(id)) return null;
            seen.add(id);
            const kids = Array.isArray(block[4]) ? block[4].slice(1).map(describe) : [];
            const name = nameOf(block);
            if (typeof name !== "string" || this._HIDDEN_BLOCKS.has(name)) {
                // Stands in for whatever hangs off it, so a hidden block the
                // loader adds at the end of a stack looks the same as none
                const real = kids.filter(kid => kid !== null);
                if (real.length === 0) return null;
                return real.length === 1 ? real[0] : real;
            }
            return [name, argsOf(block), ...kids];
        };
        const isTop = block => !Array.isArray(block[4]) || !byId.has(block[4][0]);
        const stacks = [];
        const addStack = block => {
            const stack = describe(block[0]);
            // A hidden block on its own adds nothing
            if (stack !== null) stacks.push(JSON.stringify(stack));
        };
        for (const block of byId.values()) {
            if (isTop(block)) addStack(block);
        }
        // Anything left over (a broken link) is still compared
        for (const block of byId.values()) {
            if (!seen.has(block[0])) addStack(block);
        }

        for (const block of byId.values()) {
            const name = nameOf(block);
            if (typeof name !== "string" || this._HIDDEN_BLOCKS.has(name)) continue;
            counts.set(name, (counts.get(name) || 0) + 1);

            if (name === "action" && Array.isArray(block[4])) {
                const label = byId.get(block[4][1]);
                const actionName = label ? valueOf(label) : null;
                if (actionName !== null && actionName !== undefined && actionName !== "") {
                    actions.add(String(actionName));
                }
            }
        }
        return { counts, actions, signature: stacks.sort().join("\n") };
    }

    /**
     * Compares two saved projects. edited is true when anything differs,
     * even if the block counts and actions stay the same.
     * @returns {{added: number, removed: number, newActions: string[], removedActions: string[], edited: boolean}}
     */
    _diffProjects(beforeBlocks, afterBlocks) {
        const before = this._summarizeProject(beforeBlocks);
        const after = this._summarizeProject(afterBlocks);

        let added = 0;
        let removed = 0;
        const names = new Set([...before.counts.keys(), ...after.counts.keys()]);
        for (const name of names) {
            const diff = (after.counts.get(name) || 0) - (before.counts.get(name) || 0);
            if (diff > 0) added += diff;
            else removed -= diff;
        }

        return {
            added,
            removed,
            newActions: [...after.actions].filter(a => !before.actions.has(a)),
            removedActions: [...before.actions].filter(a => !after.actions.has(a)),
            edited: before.signature !== after.signature
        };
    }

    /**
     * Turns a project diff into a short line, like "+4 blocks, -1 block,
     * new action: chorus", or "changed some blocks" when only values or
     * connections changed. Returns "" when nothing changed.
     */
    _changeSummaryText({ added, removed, newActions, removedActions, edited }) {
        const fill = (text, value) => text.replace(/%s/g, () => value);
        const parts = [];
        if (added === 1) parts.push(_("+1 block"));
        else if (added > 1) parts.push(fill(_("+%s blocks"), added));
        if (removed === 1) parts.push(_("-1 block"));
        else if (removed > 1) parts.push(fill(_("-%s blocks"), removed));
        newActions.forEach(name => parts.push(fill(_("new action: %s"), name)));
        removedActions.forEach(name => parts.push(fill(_("removed action: %s"), name)));
        if (parts.length === 0 && edited) parts.push(_("changed some blocks"));
        return parts.join(", ");
    }

    _currentWorkspaceHash() {
        try {
            const data = this.activity.prepareExport();
            return data ? this._dirtyCheckHash(data) : null;
        } catch (e) {
            return null;
        }
    }

    _hashMatchesBaseline(data, baselineHash) {
        if (!baselineHash) return true;
        const currentHash = baselineHash.startsWith("v2:")
            ? this._dirtyCheckHash(data)
            : this._simpleHash(data);
        return currentHash === baselineHash;
    }

    _hasUnsavedChanges() {
        if (this.activity?.blocks?.isLoading?.()) return false;
        try {
            const currentData = this.activity.prepareExport();
            if (!currentData) return false;
            const lastSavedHash = this._getLastSavedHash();
            if (!lastSavedHash) return false;
            return !this._hashMatchesBaseline(currentData, lastSavedHash);
        } catch (e) {
            return false;
        }
    }

    // Strips runtime mouse state from start/drum blocks (matching _summarizeProject)
    // so deferred addTurtleGraphicProps() updates and running the project do not
    // look like unsaved edits.
    _dirtyCheckHash(data) {
        try {
            const parsed = JSON.parse(data);
            if (Array.isArray(parsed)) {
                const normalized = parsed.map(block => {
                    if (
                        !Array.isArray(block) ||
                        !Array.isArray(block[1]) ||
                        (block[1][0] !== "start" && block[1][0] !== "drum") ||
                        !block[1][1] ||
                        typeof block[1][1] !== "object" ||
                        Array.isArray(block[1][1])
                    ) {
                        return block;
                    }
                    const kept = {};
                    for (const key of Object.keys(block[1][1]).sort()) {
                        if (!this._TURTLE_STATE.has(key)) {
                            kept[key] = block[1][1][key];
                        }
                    }
                    return [block[0], [block[1][0], kept], ...block.slice(2)];
                });
                return "v2:" + this._simpleHash(JSON.stringify(normalized));
            }
        } catch (e) {
            // Fall back to hashing the raw string (e.g. non-JSON test fixtures).
        }
        return "v2:" + this._simpleHash(data);
    }

    // Lightweight djb2 hash for change detection only, not security.
    _simpleHash(str) {
        let h = 5381;
        for (let i = 0; i < str.length; i++) {
            h = ((h << 5) + h) ^ str.charCodeAt(i);
        }
        return (h >>> 0).toString(36);
    }

    _getProjectData() {
        try {
            const data = this.activity.prepareExport();
            return data ? JSON.parse(data) : [];
        } catch (e) {
            return [];
        }
    }

    _getThumbnail() {
        try {
            const canvas = this.activity && this.activity.canvas;
            return canvas ? canvas.toDataURL("image/png") : null;
        } catch (_) {
            return null;
        }
    }

    _getDefaultProjectName() {
        try {
            if (
                this.activity.planet &&
                typeof this.activity.planet.getCurrentProjectName === "function"
            ) {
                const name = this.activity.planet.getCurrentProjectName();
                if (name && name.trim()) return name.trim();
            }
        } catch (e) {
            /* ignore */
        }
        return _("My Music Project");
    }

    _sanitizeRepoName(name) {
        // Letters that NFKD does not split into a base letter plus a mark.
        const LETTER_MAP = { ł: "l", ø: "o", ß: "ss", đ: "d", æ: "ae", œ: "oe" };
        // NFKD splits an accented letter into the letter plus a combining mark
        // (U+0300 to U+036F), so "Canción" becomes "cancion".
        return name
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[łøßđæœ]/g, ch => LETTER_MAP[ch])
            .replace(/[^a-z0-9]+/g, "-")
            .substring(0, 100)
            .replace(/^-+|-+$/g, "");
    }

    // Used when _sanitizeRepoName leaves nothing behind (e.g. Japanese, Hindi
    // or Russian names). Repo names are unique on the server, so each project
    // gets its own name. Not deterministic on purpose: the time and random
    // parts keep two names made at the same moment apart.
    _fallbackRepoName() {
        const random = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
        return "my-music-project-" + Date.now().toString(36) + "-" + random;
    }

    _prettifyRepoName(slug) {
        return slug
            .split("-")
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ");
    }

    _defaultCommitMessage() {
        const now = new Date();
        const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const date = now.toLocaleDateString([], {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
        //.TRANS: default name for a saved moment, e.g. "Saved at 03:11 PM on Dec 20, 2026". %1 is the time, %2 is the date; they can be reordered.
        return _("Saved at %1 on %2").replace(/%[12]/g, match => (match === "%1" ? time : date));
    }

    _relativeTime(isoDate) {
        try {
            const diff = Date.now() - new Date(isoDate).getTime();
            const minutes = Math.floor(diff / 60000);
            // One string per unit and plural, so each can be translated whole.
            const ago = (n, one, many) => (n === 1 ? one : many.replace(/%s/g, n));
            if (minutes < 1) return _("Just now");
            if (minutes < 60) return ago(minutes, _("1 minute ago"), _("%s minutes ago"));
            const hours = Math.floor(minutes / 60);
            if (hours < 24) return ago(hours, _("1 hour ago"), _("%s hours ago"));
            const days = Math.floor(hours / 24);
            if (days < 30) return ago(days, _("1 day ago"), _("%s days ago"));
            const months = Math.floor(days / 30);
            return ago(months, _("1 month ago"), _("%s months ago"));
        } catch (e) {
            return "";
        }
    }

    _parseSVG(svgStr) {
        const doc = new DOMParser().parseFromString(svgStr, "text/html");
        return doc.body.firstChild;
    }

    _showToast(message, type = "info") {
        if (this.activity) {
            if (type === "error" && typeof this.activity.errorMsg === "function") {
                this.activity.errorMsg(message, 3000);
                return;
            }
            if (typeof this.activity.textMsg === "function") {
                this.activity.textMsg(message, 3000);
                return;
            }
        }
        const existing = document.getElementById("git-toast");
        if (existing) existing.remove();
        const toast = document.createElement("div");
        toast.id = "git-toast";
        toast.className = `git-toast git-toast--${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => {
            if (toast.parentNode) toast.remove();
        }, 3000);
    }

    _makeDraggable(frame, handle) {
        let dragging = false,
            dx = 0,
            dy = 0;

        handle.addEventListener("mousedown", e => {
            if (e.target && e.target.closest && e.target.closest(".wftButton")) return;
            dragging = true;
            const r = frame.getBoundingClientRect();
            dx = e.clientX - r.left;
            dy = e.clientY - r.top;
            e.preventDefault();
        });

        let rAFId = null;
        let ticking = false;
        let lastX, lastY;
        const onMove = e => {
            if (!dragging) return;
            lastX = e.clientX;
            lastY = e.clientY;
            if (!ticking) {
                ticking = true;
                rAFId = window.requestAnimationFrame(() => {
                    const maxL = Math.max(window.innerWidth - frame.offsetWidth, 8);
                    const maxT = Math.max(window.innerHeight - frame.offsetHeight, 64);
                    frame.style.left = `${Math.min(Math.max(lastX - dx, 8), maxL)}px`;
                    frame.style.top = `${Math.min(Math.max(lastY - dy, 64), maxT)}px`;
                    ticking = false;
                });
            }
        };

        const onUp = () => {
            if (rAFId) {
                window.cancelAnimationFrame(rAFId);
                rAFId = null;
                ticking = false;
                const maxL = Math.max(window.innerWidth - frame.offsetWidth, 8);
                const maxT = Math.max(window.innerHeight - frame.offsetHeight, 64);
                frame.style.left = `${Math.min(Math.max(lastX - dx, 8), maxL)}px`;
                frame.style.top = `${Math.min(Math.max(lastY - dy, 64), maxT)}px`;
            }
            dragging = false;
        };

        document.addEventListener("mousemove", onMove, true);
        document.addEventListener("mouseup", onUp, true);
        return () => {
            document.removeEventListener("mousemove", onMove, true);
            document.removeEventListener("mouseup", onUp, true);
        };
    }
}

// Expose globally so activity.js (which runs inside an AMD require callback)
// can access the class via `typeof GitDropdownUI !== "undefined"`.
window.GitDropdownUI = GitDropdownUI;
window.gitStorage = gitStorage;

if (typeof module !== "undefined" && module.exports) {
    module.exports = GitDropdownUI;
    module.exports.gitStorage = gitStorage;
}
