// Copyright (c) 2026 Harihara Vardhan
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.

/*
   global

   NetworkMonitor
*/
/*
   exported

   OfflineCommitManager
*/

/**
 * OfflineCommitManager
 *
 * Manages offline commit drafts AND offline repo creation for the Git backend.
 * Everything is stored in ProjectStorage (IndexedDB via localforage).
 *
 * Design rules:
 *  - Student can click "Save a spot" while offline → repo creation is queued locally.
 *  - Commits are saved under a local placeholder repo ID until back online.
 *  - On reconnect: real GitHub repo is created first, then all commits are pushed.
 *  - Max 5 pending drafts per project. If cap is reached, saving is blocked.
 *  - A per-project sync lock prevents concurrent syncs.
 *
 * Offline placeholder ID prefix: "offline-draft-"
 * Any repoName starting with this prefix is a pending creation, not a real GitHub repo.
 *
 * Dependencies: ProjectStorage, ServerInterface, NetworkMonitor
 */
class OfflineCommitManager {
    /**
     * @param {Object} projectStorage   Planet.ProjectStorage instance
     * @param {Object} serverInterface  Planet.ServerInterface instance
     * @param {Function} [onReconnect]  called after connectivity is restored
     * @param {Function} [onSyncComplete] called after queued changes reach the server
     */
    constructor(projectStorage, serverInterface, onReconnect, onSyncComplete) {
        this.storage = projectStorage;
        this.server = serverInterface;
        this._onReconnect = typeof onReconnect === "function" ? onReconnect : null;
        this._onSyncComplete = typeof onSyncComplete === "function" ? onSyncComplete : null;

        // Per-project sync lock map — prevents concurrent syncPending for the same project
        this._syncingProjects = {};
        this._replays = new Map();
        this._creationBindings = new WeakMap();
        this._pendingReleases = new WeakSet();
        this._pendingDraftReleases = new Map();
        this._destroyed = false;

        // Auto-trigger on reconnect
        this._monitor = new NetworkMonitor(() => {
            if (this._destroyed) return;
            if (this._onReconnect) {
                try {
                    this._onReconnect();
                } catch (err) {
                    console.warn("[OfflineCommitManager] Reconnect handler failed:", err);
                }
            }

            this.triggerSync();
        }, null);

        // Bug fix: NetworkMonitor only fires _onOnline() on an offline→online
        // TRANSITION. After a hard refresh (Ctrl+Shift+R) or a normal page reload
        // the browser is already online from the start, so the initial probe sees
        // no change and _onOnline() is never called — leaving pending offline
        // drafts unsynced indefinitely.
        //
        // Fix: if the monitor reports online immediately, wait for ProjectStorage
        // to finish loading its IndexedDB data (storage.dataLoaded), then run an
        // initial sync pass. The 0ms setTimeout keeps it off the synchronous
        // constructor path and ensures Planet finishes wiring everything up first.
        if (this._monitor.isOnline) {
            setTimeout(() => {
                Promise.resolve(this.storage.dataLoaded)
                    .then(() => this._monitor.waitForClassification?.())
                    .then(() => this.triggerSync())
                    .catch(err =>
                        console.warn("[OfflineCommitManager] Initial sync on load failed:", err)
                    );
            }, 0);
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────

    /**
     * Generates a short random suffix (8 hex chars) for repo name uniqueness.
     * Uses crypto.getRandomValues when available, falls back to Math.random.
     */
    _randomSuffix() {
        if (typeof crypto !== "undefined" && crypto.getRandomValues) {
            const buf = new Uint32Array(1);
            crypto.getRandomValues(buf);
            return buf[0].toString(16).padStart(8, "0");
        }
        return Math.floor(Math.random() * 0xffffffff)
            .toString(16)
            .padStart(8, "0");
    }

    /**
     * Builds a GitHub-safe repo name from a project name + unique suffix.
     * Applies the same sanitization rule the backend uses:
     *   .trim().replace(/[^a-zA-Z0-9._-]/g, '-')
     * so the name survives the backend unchanged.
     * Adding the suffix means GitHub name conflicts are virtually impossible,
     * so the backend will use exactly this string — mbGitRepoName never changes.
     *
     * @param {string} projectName  human-readable project name
     * @returns {string}  e.g. "My-Jazz-Project-3f8a1b2c"
     */
    _buildRepoName(projectName) {
        const base =
            (projectName || "untitled")
                .trim()
                .replace(/[^a-zA-Z0-9._-]/g, "-") // same rule as backend
                .replace(/-{2,}/g, "-") // collapse runs of dashes
                .replace(/^-|-$/g, "") // strip leading/trailing dashes
                .slice(0, 80) || // GitHub repo name limit is 100 chars
            "untitled";
        return `${base}-${this._randomSuffix()}`;
    }

    /**
     * Generates a UUID v4 string for uniquely identifying draft commits.
     * Uses crypto.getRandomValues when available, falls back to Math.random.
     * @returns {string}  e.g. "550e8400-e29b-41d4-a716-446655440000"
     */
    _uuid() {
        if (typeof crypto !== "undefined" && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        // Polyfill for environments without crypto.randomUUID
        return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
            let r;
            if (typeof crypto !== "undefined" && crypto.getRandomValues) {
                const buf = new Uint8Array(1);
                crypto.getRandomValues(buf);
                r = buf[0] % 16;
            } else {
                r = (Math.random() * 16) | 0;
            }
            const v = c === "x" ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
    }

    /**
     * Returns true if a project has a pending (not-yet-created) GitHub repo.
     * We check ProjectStorage directly rather than sniffing the repo name,
     * so the check is reliable even after the naming scheme changes.
     *
     * @param {string} projectId
     * @returns {boolean}
     */
    _hasPendingRepo(projectId) {
        const pending = this.storage.data?.Projects?.[projectId]?.pendingRepoCreation;
        return pending?.status === "pending";
    }

    // ── Public isOnline getter ────────────────────────────────────────────

    /**
     * Public getter — ServerInterface uses this instead of reaching into _monitor.
     * @returns {boolean}
     */
    get isOnline() {
        return this._monitor.isOnline;
    }

    // ── Offline repo creation ─────────────────────────────────────────────

    /**
     * Called when the student clicks "Save a spot" while offline.
     * Queues the repo creation locally and assigns a placeholder repo ID
     * so offline commits can still be saved under it.
     *
     * @param {string} projectId      Planet project ID
     * @param {Object} projectDetails { projectName, description, tags, creatorName, thumbnail }
     * @returns {Promise<{ success: boolean, offline: boolean, repository: string }>}
     */
    async queueRepoCreation(projectId, projectDetails) {
        // Build a GitHub-safe repo name from the project name + unique suffix.
        // This name passes the backend sanitization unchanged, so it becomes
        // the actual GitHub repo name — mbGitRepoName never needs to change.
        const repoName = this._buildRepoName(projectDetails.projectName || "untitled");

        // Store creation details so we can replay POST /create when back online
        await this.storage.setPendingRepoCreation(projectId, {
            ...projectDetails,
            repoName // the final name we will send to POST /create
        });

        // Set GitRepoData immediately so commitProject() can save drafts now.
        // hashedKey is unknown until the server responds — stored as empty string.
        // It will be filled in by _createPendingRepo() on reconnect.
        await this.storage.addGitRepoData(
            projectId,
            repoName,
            projectDetails.description || "",
            projectDetails.tags || [],
            "" // placeholder — filled when repo is created
        );

        console.debug(
            `[OfflineCommitManager] Repo creation queued for project ${projectId}: ${repoName}`
        );

        return { success: true, offline: true, repository: repoName };
    }

    /**
     * Creates the GitHub repo for a project that was started offline.
     * Uses the first offline draft as the initial commit data.
     * Subsequent drafts are pushed via syncPending().
     *
     * @param {string} projectId
     * @param {Object} pendingCreation  the pendingRepoCreation object from ProjectStorage
     * @returns {Promise<{ success: boolean, synced: number }>}
     */
    async _createPendingRepo(projectId, pendingCreation) {
        const canSend = () => !this._destroyed && this.isOnline;
        if (this._pendingReleases.has(pendingCreation))
            await this._releaseUnsentCreation(projectId, pendingCreation);
        const preparation = await this.storage.preparePendingRepoCreation(
            projectId,
            pendingCreation,
            canSend
        );
        if (!preparation) return { success: false, synced: 0 };

        let { binding } = preparation;
        if (!binding) {
            const details = {
                description: pendingCreation.description || "",
                tags: pendingCreation.tags || []
            };
            if (preparation.attempted) {
                binding =
                    preparation.returnedBinding || this._creationBindings.get(pendingCreation);
                if (!binding) {
                    const requested = pendingCreation.repoName;
                    const repoName = this.server.getRecoveredRepoName?.(requested) || requested;
                    const key = this.server.getKey?.(repoName);
                    if (!key) {
                        const timeout = this.server.RequestTimeout || 20000;
                        if (Date.now() >= (preparation.startedAt || 0) + timeout)
                            this._showSyncRecovery(projectId, {
                                kind: "create",
                                repoName: requested
                            });
                        return { success: false, synced: 0 };
                    }
                    binding = { ...details, repoName, hashedKey: key };
                }
            } else {
                if (
                    !canSend() ||
                    this.storage.data?.Projects?.[projectId]?.pendingRepoCreation !==
                        pendingCreation
                ) {
                    await this._releaseUnsentCreation(projectId, pendingCreation);
                    return { success: false, synced: 0 };
                }
                const payload = JSON.stringify({
                    ProjectName: pendingCreation.projectName || "Untitled",
                    ProjectData: preparation.projectData,
                    ProjectDescription: details.description,
                    ProjectTags: details.tags,
                    ProjectCreatorName: pendingCreation.creatorName || "",
                    thumbnail: pendingCreation.thumbnail || "",
                    repoName: pendingCreation.repoName
                });
                const result = await new Promise(resolve =>
                    this.server.addProject(payload, resolve, true)
                );
                if (!result?.success || !result.key || !result.repository) {
                    if (result?.notSent)
                        await this._releaseUnsentCreation(projectId, pendingCreation);
                    else
                        this._showSyncRecovery(projectId, {
                            kind: "create",
                            repoName: pendingCreation.repoName
                        });
                    return { success: false, synced: 0 };
                }
                binding = { ...details, repoName: result.repository, hashedKey: result.key };
                this._creationBindings.set(pendingCreation, binding);
                await this.storage
                    .savePendingRepoBinding(projectId, pendingCreation, binding)
                    .catch(error =>
                        console.warn(
                            "[OfflineCommitManager] Could not journal the returned binding:",
                            error
                        )
                    );
            }
            if (
                !(await this.storage.confirmPendingRepoCreation(
                    projectId,
                    pendingCreation,
                    binding
                ))
            ) {
                return { success: false, synced: 0 };
            }
        }
        const { repoName: actualRepoName, hashedKey: realKey } = binding;

        // Notify parent window so toolbar shows the confirmed repo + key
        try {
            // Our own origin, not "*", since this carries the repo key.
            window.parent?.postMessage(
                { type: "MB_GIT_STATE", repoName: actualRepoName, hashedKey: realKey },
                window.location.origin
            );
        } catch (_) {
            /* cross-origin guard */
        }

        console.debug(
            `[OfflineCommitManager] Pending repo created: ${actualRepoName}. Syncing all drafts…`
        );

        // Push ALL drafts (draft 1, 2, 3, …) to the real repo as proper commits
        const syncResult = await this.syncPending(projectId, actualRepoName, realKey);
        return {
            success: syncResult.success,
            synced: syncResult.synced || 0
        };
    }

    async _releaseUnsentCreation(id, pending) {
        this._pendingReleases.add(pending);
        await this.storage.releasePendingRepoCreation(id, pending);
        this._pendingReleases.delete(pending);
    }

    async _releaseDraftReplay(projectId, draftId, attempt) {
        this._pendingDraftReleases.set(projectId, { draftId, attempt });
        await this.storage.settleDraftReplay(projectId, draftId, attempt, false);
        this._pendingDraftReleases.delete(projectId);
    }

    _showSyncRecovery(projectId, request) {
        window.parent?.postMessage(
            { type: "MB_SYNC_RECOVERY_NEEDED", projectId, ...request },
            window.location.origin
        );
    }

    async keepUnconfirmedLocal(projectId, request) {
        if (this._syncingProjects[projectId] || this._replays.has(projectId)) return false;
        const pending = this.storage.data?.Projects?.[projectId]?.pendingRepoCreation;
        if (request.kind === "create" && pending && this._creationBindings.has(pending))
            return false;
        return this.storage.keepUnconfirmedLocal(projectId, request);
    }

    // ── Connectivity hook ─────────────────────────────────────────────────

    /**
     * Public method to trigger an immediate sync check if online.
     * Can be called whenever network connectivity is confirmed (e.g. by gitDropdown.js).
     */
    async triggerSync() {
        if (this._destroyed || !this.isOnline) return;
        return this._onOnline();
    }

    /** Run each project's recovery independently so a stalled request cannot block the others. */
    async _onOnline() {
        const projects = this.storage.data?.Projects || {};
        const replays = [];
        for (const id of Object.keys(projects)) {
            if (this._destroyed || !this.isOnline) break;
            const active = this._replays.get(id);
            if (active) active.requested = true;
            else replays.push(this._replayProject(id));
        }
        await Promise.all(replays);
    }

    async _replayProject(id) {
        const active = { requested: false };
        this._replays.set(id, active);
        try {
            do {
                active.requested = false;
                try {
                    const project = this.storage.data?.Projects?.[id];
                    if (this._hasPendingRepo(id)) {
                        const result = await this._createPendingRepo(
                            id,
                            project.pendingRepoCreation
                        );
                        this._notifySyncComplete(
                            result?.synced || 0,
                            Boolean(
                                this.storage.data?.Projects?.[id]?.GitRepoData?.hashedKey &&
                                !this._hasPendingRepo(id)
                            )
                        );
                    } else if (project?.commitDrafts?.some(d => d?.status === "pending")) {
                        const git = project.GitRepoData;
                        if (git?.repoName && git.hashedKey) {
                            const result = await this.syncPending(id, git.repoName, git.hashedKey);
                            this._notifySyncComplete(result?.synced || 0);
                        }
                    }
                } catch (error) {
                    console.error(
                        `[OfflineCommitManager] Auto-sync failed for project ${id}:`,
                        error
                    );
                }
            } while (active.requested && !this._destroyed && this.isOnline);
        } finally {
            this._replays.delete(id);
        }
    }

    _notifySyncComplete(syncedCount, published = false, reconciled = false) {
        // Notify the parent window (gitDropdown.js) so the Time Travel panel
        // can auto-refresh and remove "Sync Pending" badges from synced commits.
        if (syncedCount > 0 || reconciled) {
            try {
                window.parent?.postMessage(
                    { type: "MB_SYNC_COMPLETE", synced: syncedCount },
                    window.location.origin
                );
            } catch (_) {
                /* cross-origin guard */
            }

            if (syncedCount > 0) {
                console.debug(
                    `[OfflineCommitManager] Auto-sync complete: ${syncedCount} commit(s) pushed to GitHub.`
                );
            }
        }
        // A new repo may be published without any queued commit drafts.
        if ((syncedCount > 0 || published) && this._onSyncComplete) {
            try {
                this._onSyncComplete();
            } catch (err) {
                console.warn("[OfflineCommitManager] Sync completion handler failed:", err);
            }
        }
    }

    // ── Draft management ─────────────────────────────────────────────────

    /**
     * Saves a new offline commit draft for a project.
     *
     * Returns an object describing the result:
     *  { saved: true }                  — draft saved OK
     *  { saved: false, reason: 'cap' }  — 5-draft cap reached; save is blocked
     *
     * @param {string} projectId     Planet project ID
     * @param {*}      data          projectData to snapshot
     * @param {string} message       commit message written by the student
     * @returns {Promise<{ saved: boolean, reason?: string }>}
     */
    async saveDraft(projectId, data, message) {
        const draft = {
            id: this._uuid(),
            message: message || "Offline save",
            data: data,
            timestamp: Date.now(),
            status: "pending",
            sha: null
        };

        const saved = await this.storage.addCommitDraft(projectId, draft);

        if (!saved) {
            return {
                saved: false,
                reason: this.storage.data?.Projects?.[projectId] ? "cap" : "missing"
            };
        }

        console.debug(`[OfflineCommitManager] Draft saved for project ${projectId}:`, draft.id);
        return { saved: true };
    }

    /**
     * Syncs all pending drafts for a project to GitHub, oldest-first.
     * Stops at the first failure. Per-project lock prevents concurrent calls.
     *
     * @param {string}   projectId
     * @param {string}   repoName    GitHub repo slug (real, not placeholder)
     * @param {string}   hashedKey   ownership key
     * @returns {Promise<{ success: boolean, synced: number, error?: string }>}
     */
    async syncPending(projectId, repoName, hashedKey) {
        if (this._syncingProjects[projectId]) {
            console.debug(
                `[OfflineCommitManager] Sync already in progress for project ${projectId}, skipping.`
            );
            return { success: false, error: "sync_in_progress" };
        }

        // Fall back to GitRepoData if explicit values not provided
        const project = this.storage.data?.Projects?.[projectId];
        const gitData = project?.GitRepoData;
        const repo = repoName || gitData?.repoName;
        const key = hashedKey || gitData?.hashedKey;
        const bindingMatches = () =>
            this.storage.data?.Projects?.[projectId] === project &&
            project?.GitRepoData === gitData &&
            gitData?.repoName === repo &&
            gitData?.hashedKey === key;

        // Block if no key (repo has been named but not yet created on GitHub)
        if (!repo || !key) {
            console.warn(
                `[OfflineCommitManager] Cannot sync project ${projectId} — ` +
                    (this._hasPendingRepo(projectId)
                        ? "repo not yet created on GitHub."
                        : "missing repo or key.")
            );
            return { success: false, error: "missing_or_pending_key" };
        }

        this._syncingProjects[projectId] = true;
        let syncedCount = 0;
        let reconciled = false;

        try {
            const release = this._pendingDraftReleases.get(projectId);
            if (release)
                await this._releaseDraftReplay(projectId, release.draftId, release.attempt);
            const drafts = (this.storage.data?.Projects?.[projectId]?.commitDrafts || [])
                .filter(d => d.status === "pending")
                .sort((a, b) => a.timestamp - b.timestamp); // oldest first

            for (const draft of drafts) {
                const persisted = await this.storage.get(this.storage.LocalStorageKey);
                const stored = persisted?.Projects?.[projectId];
                if (
                    this._destroyed ||
                    !this.isOnline ||
                    !bindingMatches() ||
                    (persisted?.Projects &&
                        (!stored ||
                            stored.GitRepoData?.repoName !== repo ||
                            stored.GitRepoData?.hashedKey !== key))
                )
                    return { success: false, synced: syncedCount };

                const savedDraft = stored?.commitDrafts?.find?.(entry => entry?.id === draft.id);
                if (savedDraft?.status === "synced") {
                    draft.status = "synced";
                    draft.sha = savedDraft.sha;
                    reconciled = true;
                    continue;
                }
                if (
                    stored &&
                    !savedDraft &&
                    this.storage.baseData?.Projects?.[projectId]?.commitDrafts?.some(
                        entry => entry?.id === draft.id
                    )
                ) {
                    const current = this.storage.data.Projects[projectId];
                    current.commitDrafts = current.commitDrafts.filter(
                        entry => entry.id !== draft.id
                    );
                    reconciled = true;
                    continue;
                }

                // Import reservations left by the previous version. New attempts
                // are recorded with the draft under the project storage lock.
                let legacyAttempt = false;
                try {
                    legacyAttempt = Boolean(
                        localStorage.getItem("mbGitPendingEdit:" + projectId + ":" + draft.id)
                    );
                } catch (_) {
                    // Web Storage is optional for new attempts.
                }
                const timeout = legacyAttempt ? 0 : this.server.RequestTimeout || 20000;
                const reservation = await this.storage.reserveDraftReplay(
                    projectId,
                    draft.id,
                    repo,
                    key,
                    {
                        id: this._uuid(),
                        timeout
                    }
                );
                if (!reservation) return { success: false, synced: syncedCount };
                if (reservation.error === "SYNC_UNAVAILABLE") {
                    window.parent?.postMessage(
                        { type: "MB_SYNC_UNAVAILABLE", projectId },
                        window.location.origin
                    );
                    return { success: false, synced: syncedCount, error: reservation.error };
                }
                const { attempt, started } = reservation;
                const recovery = { kind: "edit", draftId: draft.id, attemptId: attempt.id };
                if (!started) {
                    if (attempt.until <= Date.now()) this._showSyncRecovery(projectId, recovery);
                    return { success: false, synced: syncedCount, error: "EDIT_RESULT_UNCERTAIN" };
                }
                if (
                    this._destroyed ||
                    !this.isOnline ||
                    !bindingMatches() ||
                    attempt.until <= Date.now()
                ) {
                    await this._releaseDraftReplay(projectId, draft.id, attempt);
                    return { success: false, synced: syncedCount };
                }
                const result = await new Promise((resolve, reject) => {
                    Promise.resolve(
                        this.server.editProject(
                            repo,
                            key,
                            draft.data,
                            draft.message,
                            resolve,
                            attempt.until
                        )
                    ).catch(reject);
                });

                if (!result || !result.success) {
                    const uncertain = !result || result.uncertain === true;
                    if (uncertain)
                        await this.storage.settleDraftReplay(projectId, draft.id, attempt, true);
                    else await this._releaseDraftReplay(projectId, draft.id, attempt);
                    if (uncertain) this._showSyncRecovery(projectId, recovery);
                    console.warn(
                        `[OfflineCommitManager] Sync failed on draft ${draft.id}:`,
                        result?.error
                    );
                    return {
                        success: false,
                        synced: syncedCount,
                        error: result?.error || "edit_failed"
                    };
                }

                await this.storage.updateDraftStatus(
                    projectId,
                    draft.id,
                    "synced",
                    result.sha || null
                );
                syncedCount++;
                console.debug(
                    `[OfflineCommitManager] Synced draft ${draft.id} (${syncedCount}/${drafts.length})`
                );
            }

            // Refresh local commit cache after a full successful sync
            await this.refreshCache(projectId, repo);

            return { success: true, synced: syncedCount };
        } finally {
            this._syncingProjects[projectId] = false;
            if (reconciled && syncedCount === 0) this._notifySyncComplete(0, false, true);
        }
    }

    // ── History & cache ───────────────────────────────────────────────────

    /**
     * Returns the merged local history view (pending drafts + cached commits).
     * Sorted newest-first. Used when offline.
     *
     * @param {string} projectId
     * @returns {Array<Object>}
     */
    getLocalHistory(projectId) {
        const hasPendingRepo = this._hasPendingRepo(projectId);

        const drafts = (this.storage.data?.Projects?.[projectId]?.commitDrafts || []).map(d => ({
            sha: d.sha || null,
            message: d.message,
            date: new Date(d.timestamp).toISOString(),
            status:
                d.status === "pending" ? (hasPendingRepo ? "pending-repo" : "pending") : "synced",
            draftId: d.id,
            projectData: d.data
        }));

        const cached = this.storage.getCachedCommits(projectId).map(c => ({
            ...c,
            status: "synced"
        }));

        // Combine drafts and cached commits. De-duplicate by sha if both exist.
        const shaMap = new Map();
        [...drafts, ...cached].forEach(item => {
            const key = item.sha || item.draftId || item.date;
            if (!shaMap.has(key) || item.projectData) {
                shaMap.set(key, item);
            }
        });

        return Array.from(shaMap.values()).sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    /**
     * Fetches the latest commit history from GitHub and caches the last 3 entries
     * (metadata only — no data blobs).
     *
     * @param {string} projectId
     * @param {string} repoName
     * @returns {Promise<void>}
     */
    async refreshCache(projectId, repoName) {
        const repo = repoName || this.storage.data?.Projects?.[projectId]?.GitRepoData?.repoName;

        // Don't try to fetch from GitHub if the repo hasn't been created yet
        if (!repo || this._hasPendingRepo(projectId)) return;

        const result = await new Promise(resolve => {
            this.server.getCommitHistory(repo, resolve);
        });

        if (!result || !result.success || !Array.isArray(result.data)) return;

        const metaOnly = result.data.slice(0, 3).map(c => ({
            sha: c.sha,
            message: c.message || c.commit?.message || "",
            author: c.author || c.commit?.author?.name || "",
            date: c.date || c.commit?.author?.date || new Date().toISOString()
        }));

        await this.storage.setCachedCommits(projectId, metaOnly);

        // Synced drafts represented by the history just cached would show twice in the
        // offline timeline (PUT /edit returns no sha to match them by), each keeping a full
        // project copy. The cache holds only the newest 3 commits, so older synced drafts are
        // never matched and stay as the offline record of those saves.
        await this.storage.removeSyncedDrafts(projectId, metaOnly);

        console.debug(
            `[OfflineCommitManager] Cache refreshed for ${repo}: ${metaOnly.length} commits`
        );
    }

    // ── Teardown ──────────────────────────────────────────────────────────

    /** Removes event listeners. Call if the Planet iframe is torn down. */
    destroy() {
        this._destroyed = true;
        this._monitor.destroy();
    }
}

// Export for Jest tests
if (typeof module !== "undefined" && module.exports) {
    module.exports = OfflineCommitManager;
}
