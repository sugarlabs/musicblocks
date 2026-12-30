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

        // Auto-trigger on reconnect
        this._monitor = new NetworkMonitor(() => {
            if (this._onReconnect) {
                try {
                    this._onReconnect();
                } catch (err) {
                    console.warn("[OfflineCommitManager] Reconnect handler failed:", err);
                }
            }

            this._onOnline();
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
                (this.storage.dataLoaded || Promise.resolve())
                    .then(() => this._onOnline())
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
     * Returns true while a GitHub creation or its confirmation still needs saving.
     * We check ProjectStorage directly rather than sniffing the repo name,
     * so the check is reliable even after the naming scheme changes.
     *
     * @param {string} projectId
     * @returns {boolean}
     */
    _hasPendingRepo(projectId) {
        const pending = this.storage.data?.Projects?.[projectId]?.pendingRepoCreation;
        return pending?.status === "pending" || pending?.status === "confirmed";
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
     * Uses the project snapshot as the initial commit data.
     * Drafts are pushed as named commits via syncPending().
     *
     * @param {string} projectId
     * @param {Object} pendingCreation  the pendingRepoCreation object from ProjectStorage
     * @returns {Promise<{ success: boolean, synced: number }>}
     */
    async _createPendingRepo(projectId, pendingCreation) {
        const persisted = this.storage._readLibrary(
            await this.storage.get(this.storage.LocalStorageKey)
        );
        const project = this.storage.data?.Projects?.[projectId];
        const saved = persisted?.Projects?.[projectId];
        if (
            project?.pendingRepoCreation !== pendingCreation ||
            (persisted && this.storage.baseData?.Projects?.[projectId] && !saved) ||
            saved?.RetiredRepoCreation?.repoName === pendingCreation.repoName ||
            (saved?.pendingRepoCreation &&
                saved.pendingRepoCreation.repoName !== pendingCreation.repoName)
        )
            return { success: false, synced: 0 };

        if (
            pendingCreation.status === "confirmed" ||
            (saved?.GitRepoData?.hashedKey && saved.pendingRepoCreation?.status !== "pending")
        ) {
            const binding = await this.storage.confirmPendingRepoCreation(
                projectId,
                pendingCreation
            );
            if (!binding) return { success: false, synced: 0 };
            return this._syncCreatedRepo(projectId, binding);
        }

        const storedRequest = saved?.pendingRepoCreation;
        const matchesSavedRequest = storedRequest?.repoName === pendingCreation.repoName;
        const request = matchesSavedRequest ? storedRequest : pendingCreation;
        const newest =
            matchesSavedRequest && (saved.DateLastModified ?? 0) >= (project.DateLastModified ?? 0)
                ? saved
                : project;
        const initialData = Object.hasOwn(request, "selectedProjectData")
            ? request.selectedProjectData
            : (newest.ProjectData ?? null);

        // Send the pre-generated repoName (from queueRepoCreation) so the
        // backend uses exactly this name — mbGitRepoName stays the same.
        const payload = JSON.stringify({
            ProjectName: pendingCreation.projectName || "Untitled",
            ProjectData: initialData,
            ProjectDescription: pendingCreation.description || "",
            ProjectTags: pendingCreation.tags || [],
            ProjectCreatorName: pendingCreation.creatorName || "",
            thumbnail: pendingCreation.thumbnail || "",
            repoName: pendingCreation.repoName // pre-generated, GitHub-safe
        });

        const result = await new Promise(resolve => {
            this.server.addProject(payload, resolve);
        });

        if (!result || !result.success) {
            console.error(
                `[OfflineCommitManager] Failed to create pending repo for project ${projectId}:`,
                result?.error
            );
            return { success: false, synced: 0 };
        }

        const binding = await this.storage.confirmPendingRepoCreation(projectId, pendingCreation, {
            repoName: result.repository,
            description: pendingCreation.description || "",
            tags: pendingCreation.tags || [],
            hashedKey: result.key
        });
        if (!binding) return { success: false, synced: 0 };
        return this._syncCreatedRepo(projectId, binding);
    }

    async _syncCreatedRepo(projectId, { repoName, hashedKey }) {
        // Notify parent window so toolbar shows the confirmed repo + key
        try {
            // Our own origin, not "*", since this carries the repo key.
            window.parent?.postMessage(
                { type: "MB_GIT_CREATION_CONFIRMED", projectId, repoName, hashedKey },
                window.location.origin
            );
        } catch (_) {
            /* cross-origin guard */
        }

        console.debug(
            `[OfflineCommitManager] Pending repo created: ${repoName}. Syncing all drafts…`
        );

        // Push ALL drafts (draft 1, 2, 3, …) to the real repo as proper commits
        const syncResult = await this.syncPending(projectId, repoName, hashedKey);
        return {
            success: syncResult.success,
            synced: syncResult.synced || 0
        };
    }

    // ── Connectivity hook ─────────────────────────────────────────────────

    /**
     * Public method to trigger an immediate sync check if online.
     * Can be called whenever network connectivity is confirmed (e.g. by gitDropdown.js).
     */
    async triggerSync() {
        if (!this.isOnline) return;
        return this._onOnline();
    }

    /**
     * Called automatically when the browser comes back online.
     *
     * Two-pass approach:
     *  Pass 1: create any pending repos (this also triggers sync for those projects)
     *  Pass 2: sync pending commits for projects that already had real repos
     */
    async _onOnline() {
        if (this.storage.recoveryWritePending) return;
        if (this._syncingAll) return;
        this._syncingAll = true;
        try {
            if (this.storage.hasUnpersistedRecoveredCopies) {
                try {
                    await this.storage.persistRecoveredCopies();
                } catch (error) {
                    console.warn("[OfflineCommitManager] Could not save recovered copies:", error);
                    return;
                }
            }
            const projects = this.storage.data?.Projects || {};
            let syncedCount = 0;
            let publishedCount = 0;

            // Pass 1 — create any pending repos first (each triggers its own syncPending)
            for (const id of Object.keys(projects)) {
                if (this._hasPendingRepo(id)) {
                    const pending = projects[id].pendingRepoCreation;
                    try {
                        const result = await this._createPendingRepo(id, pending);
                        syncedCount += result?.synced || 0;
                        if (projects[id]?.GitRepoData?.hashedKey && !this._hasPendingRepo(id))
                            publishedCount++;
                    } catch (err) {
                        console.error(
                            `[OfflineCommitManager] Pending repo creation failed for ${id}:`,
                            err
                        );
                    }
                }
            }

            // Pass 2 — sync pending commits for projects with existing real repos
            for (const id of Object.keys(projects)) {
                // Skip projects whose repo is still being created (Pass 1 handles them)
                if (this._hasPendingRepo(id)) continue;

                const hasPending = (projects[id]?.commitDrafts || []).some(
                    d => d.status === "pending"
                );
                if (!hasPending) continue;

                const gitData = projects[id].GitRepoData;

                if (!gitData?.repoName || !gitData?.hashedKey) {
                    console.warn(
                        `[OfflineCommitManager] Project ${id} has pending drafts but no repo. ` +
                            "Drafts are safe — publish the project first to sync them."
                    );
                    continue;
                }

                const replay = binding =>
                    this.syncPending(id, binding.repoName, binding.hashedKey).catch(error => {
                        console.error(
                            "[OfflineCommitManager] Auto-sync failed for project " + id,
                            error
                        );
                        return null;
                    });
                const result = await replay(gitData);
                syncedCount += result?.synced || 0;
                if (result?.error === "binding_changed") {
                    const current = projects[id]?.GitRepoData;
                    if (current?.repoName && current.hashedKey) {
                        const retried = await replay(current);
                        syncedCount += retried?.synced || 0;
                    }
                }
            }

            // Notify the parent window (gitDropdown.js) so the Time Travel panel
            // can auto-refresh and remove "Sync Pending" badges from synced commits.
            if (syncedCount > 0) {
                try {
                    window.parent?.postMessage(
                        { type: "MB_SYNC_COMPLETE", synced: syncedCount },
                        window.location.origin
                    );
                } catch (_) {
                    /* cross-origin guard */
                }

                console.debug(
                    `[OfflineCommitManager] Auto-sync complete: ${syncedCount} commit(s) pushed to GitHub.`
                );
            }
            // A new repo may be published without any queued commit drafts.
            if ((syncedCount > 0 || publishedCount > 0) && this._onSyncComplete) {
                try {
                    this._onSyncComplete();
                } catch (err) {
                    console.warn("[OfflineCommitManager] Sync completion handler failed:", err);
                }
            }
        } finally {
            this._syncingAll = false;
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
    async saveDraft(projectId, data, message, repoName) {
        const draft = {
            id: this._uuid(),
            message: message || "Offline save",
            data: data,
            timestamp: Date.now(),
            status: "pending",
            sha: null,
            ...(repoName ? { repoName } : {})
        };

        const saved = await this.storage.addCommitDraft(projectId, draft);

        if (!saved) {
            return { saved: false, reason: "cap" };
        }

        if (saved === "local-copy") return { saved: true, localCopy: true };
        if (saved === "local-copy-cap") return { saved: false, reason: "local-copy-cap" };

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
        const gitData = this.storage.data?.Projects?.[projectId]?.GitRepoData;
        const originalRepo = gitData?.repoName;
        const originalKey = gitData?.hashedKey;
        const bindingMatches = project =>
            project?.GitRepoData?.repoName === originalRepo &&
            project?.GitRepoData?.hashedKey === originalKey;
        const repo = repoName || originalRepo;
        const key = hashedKey || originalKey;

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

        try {
            const recovered = await this.storage.recoverIncompatibleDrafts?.(projectId);
            if (recovered) {
                window.parent?.postMessage(
                    { type: "MB_LOCAL_DRAFTS_RECOVERED", projectId },
                    window.location.origin
                );
            }
            const project = this.storage.data?.Projects?.[projectId];
            if (!bindingMatches(project))
                return { success: false, synced: syncedCount, error: "binding_changed" };
            const drafts = (project?.commitDrafts || [])
                .filter(d => d.status === "pending")
                .sort((a, b) => a.timestamp - b.timestamp); // oldest first

            for (const draft of drafts) {
                const current = this.storage.data?.Projects?.[projectId];
                if (current !== project || !bindingMatches(current))
                    return { success: false, synced: syncedCount, error: "binding_changed" };
                if (
                    !current?.commitDrafts?.includes(draft) ||
                    (draft.repoName && ![repo, gitData?.creationRequest].includes(draft.repoName))
                )
                    continue;
                const result = await new Promise(resolve => {
                    this.server.editProject(repo, key, draft.data, draft.message, resolve);
                });

                if (!result || !result.success) {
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
        this._monitor.destroy();
    }
}

// Export for Jest tests
if (typeof module !== "undefined" && module.exports) {
    module.exports = OfflineCommitManager;
}
