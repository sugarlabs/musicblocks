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
        this._projectOperations = new Map();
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

    async replaceUnconfirmedCreation(projectId, expected, projectName) {
        const replacement = await this._queueProjectOperation(projectId, async () => {
            const project = this.storage.data?.Projects?.[projectId];
            const pending = project?.pendingRepoCreation;
            if (
                pending !== expected ||
                !pending?.creationUnconfirmed ||
                pending.confirmedRepository ||
                project.GitRepoData?.hashedKey
            )
                return null;

            const repoName = this._buildRepoName(projectName);
            const previousBinding = project.GitRepoData;
            const previousRepositories = project.unconfirmedRepositories;
            const next = { ...pending, projectName, repoName };
            delete next.creationUnconfirmed;
            project.pendingRepoCreation = next;
            project.GitRepoData = { ...previousBinding, repoName, hashedKey: "" };
            project.unconfirmedRepositories = [
                ...new Set([...(previousRepositories || []), pending.repoName])
            ];
            try {
                await this.storage.save();
            } catch (error) {
                if (project.pendingRepoCreation === next) {
                    project.pendingRepoCreation = pending;
                    project.GitRepoData = previousBinding;
                    project.unconfirmedRepositories = previousRepositories;
                    try {
                        await this.storage.save();
                    } catch (rollbackError) {
                        console.error(
                            "[OfflineCommitManager] Could not save recovery rollback:",
                            rollbackError
                        );
                    }
                }
                throw error;
            }
            return repoName;
        });
        if (replacement) await this.triggerSync();
        return replacement;
    }

    async resolveUnconfirmedEdit(projectId, draft, resolution) {
        if (resolution !== "retry" && resolution !== "synced") return false;
        const changed = await this._queueProjectOperation(projectId, async () => {
            const project = this.storage.data?.Projects?.[projectId];
            if (
                !project?.commitDrafts?.includes(draft) ||
                draft.status !== "pending" ||
                !draft.replayUnconfirmed
            )
                return false;
            delete draft.replayUnconfirmed;
            if (resolution === "synced") {
                draft.status = "synced";
                draft.manuallyAcknowledged = true;
            }
            try {
                await this.storage.save();
            } catch (error) {
                draft.replayUnconfirmed = true;
                draft.status = "pending";
                delete draft.manuallyAcknowledged;
                try {
                    await this.storage.save();
                } catch (rollbackError) {
                    console.error(
                        "[OfflineCommitManager] Could not save recovery rollback:",
                        rollbackError
                    );
                }
                throw error;
            }
            return true;
        });
        if (changed) await this.triggerSync();
        return changed;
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
        if (this.storage.data?.Projects?.[projectId]?.pendingRepoCreation !== pendingCreation)
            return { success: false, synced: 0 };
        const receiptKey = JSON.stringify([
            "mbGitCreateReceipt",
            projectId,
            pendingCreation.repoName
        ]);
        let receipt;
        try {
            const saved = JSON.parse(localStorage.getItem(receiptKey));
            if (saved?.repository && saved.key) receipt = saved;
        } catch (_) {
            // The project record may still contain the confirmation.
        }
        if (
            pendingCreation.creationUnconfirmed &&
            !pendingCreation.confirmedRepository &&
            !receipt
        ) {
            return { success: false, synced: 0, error: "CREATE_UNCONFIRMED" };
        }
        // Sort drafts oldest-first; the first draft's data becomes the initial commit
        const drafts = (this.storage.data?.Projects?.[projectId]?.commitDrafts || [])
            .filter(d => d.status === "pending")
            .sort((a, b) => a.timestamp - b.timestamp);

        // Use the project's stored data as the initial file content in the repo.
        // Do NOT use drafts[0].data here — all drafts are pushed as proper named
        // commits via syncPending, so the student's first offline commit message
        // appears correctly in the timeline.
        const initialData = this.storage.data?.Projects?.[projectId]?.ProjectData || null;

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

        const result =
            pendingCreation.confirmedRepository ||
            receipt ||
            (await new Promise(resolve => {
                Promise.resolve(this.server.addProject(payload, resolve, false, true)).catch(() =>
                    resolve({ success: false, error: "CREATE_UNCONFIRMED" })
                );
            }));

        if (
            result?.error === "CREATE_UNCONFIRMED" &&
            this.storage.data?.Projects?.[projectId]?.pendingRepoCreation === pendingCreation
        ) {
            pendingCreation.creationUnconfirmed = true;
            await this.storage.save();
        }

        if (!result || !result.success || result.offline || !result.repository || !result.key) {
            console.error(
                `[OfflineCommitManager] Failed to create pending repo for project ${projectId}:`,
                result?.error
            );
            return { success: false, synced: 0 };
        }

        const stillPending = () =>
            this.storage.data?.Projects?.[projectId]?.pendingRepoCreation === pendingCreation;
        if (!stillPending()) return { success: false, synced: 0 };

        // result.repository should equal pendingCreation.repoName (same name we sent).
        // In the rare case GitHub appended a UUID suffix (name conflict), we update
        // GitRepoData with the actual name the server returned.
        const actualRepoName = result.repository;
        const realKey = result.key;

        pendingCreation.confirmedRepository = {
            success: true,
            repository: actualRepoName,
            key: realKey
        };
        this.server.saveKey?.(actualRepoName, realKey);
        try {
            localStorage.setItem(receiptKey, JSON.stringify(pendingCreation.confirmedRepository));
        } catch (_) {
            // The library remains the primary store for the confirmation.
        }
        await this.storage.save();

        if (!stillPending()) return { success: false, synced: 0 };

        if (actualRepoName !== pendingCreation.repoName) {
            // Unexpected name change — update GitRepoData and notify parent window
            console.warn(
                `[OfflineCommitManager] Repo name changed by server: ` +
                    `${pendingCreation.repoName} → ${actualRepoName}. Updating GitRepoData.`
            );
        }

        // Update GitRepoData: repoName is confirmed, hashedKey is now known
        await this.storage.addGitRepoData(
            projectId,
            actualRepoName,
            pendingCreation.description || "",
            pendingCreation.tags || [],
            realKey
        );

        // Clear the pending creation flag
        if (!stillPending()) return { success: false, synced: 0 };
        await this.storage.clearPendingRepoCreation(projectId);
        if (!this.storage.data?.Projects?.[projectId]) return { success: false, synced: 0 };
        try {
            localStorage.removeItem(receiptKey);
        } catch (_) {
            /* best effort */
        }

        // All drafts (including the first) are pushed as proper named commits
        // via syncPending — do NOT mark any draft as synced here.
        // The repo was initialised with the project's stored data; the student's
        // offline commits will appear in the timeline with their original messages.

        // Notify parent window so toolbar shows the confirmed repo + key
        try {
            window.parent?.postMessage(
                { type: "MB_GIT_STATE", repoName: actualRepoName, hashedKey: realKey },
                "*"
            );
        } catch (_) {
            /* cross-origin guard */
        }

        console.debug(
            `[OfflineCommitManager] Pending repo created: ${actualRepoName}. Syncing all drafts…`
        );

        // The caller holds the project queue while handing off to ordinary replay.
        const syncResult = await this._syncPending(projectId, actualRepoName, realKey);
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
        if (this._syncingAll) {
            this._syncRequested = true;
            return;
        }
        this._syncingAll = true;
        try {
            const projects = this.storage.data?.Projects || {};
            let syncedCount = 0;
            let publishedCount = 0;

            // Pass 1 — create any pending repos first (each triggers its own syncPending)
            for (const id of Object.keys(projects)) {
                if (this._hasPendingRepo(id)) {
                    const pending = projects[id].pendingRepoCreation;
                    try {
                        const result = await this._queueProjectOperation(id, () =>
                            this._createPendingRepo(id, pending)
                        );
                        syncedCount += result?.synced || 0;
                        if (this.storage.data?.Projects?.[id] && !this._hasPendingRepo(id))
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

                const project = this.storage.data?.Projects?.[id];
                if (!project) continue;
                const hasPending = (project.commitDrafts || []).some(d => d.status === "pending");
                if (!hasPending) continue;

                const gitData = project.GitRepoData;

                if (!gitData?.repoName || !gitData?.hashedKey) {
                    console.warn(
                        `[OfflineCommitManager] Project ${id} has pending drafts but no repo. ` +
                            "Drafts are safe — publish the project first to sync them."
                    );
                    continue;
                }

                const result = await this.syncPending(
                    id,
                    gitData.repoName,
                    gitData.hashedKey
                ).catch(err => {
                    console.error(
                        `[OfflineCommitManager] Auto-sync failed for project ${id}:`,
                        err
                    );
                    return null;
                });

                if (result && result.synced > 0) {
                    syncedCount += result.synced;
                }
            }

            // Notify the parent window (gitDropdown.js) so the Time Travel panel
            // can auto-refresh and remove "Sync Pending" badges from synced commits.
            if (syncedCount > 0) {
                try {
                    window.parent?.postMessage(
                        { type: "MB_SYNC_COMPLETE", synced: syncedCount },
                        "*"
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
            if (this._syncRequested) {
                this._syncRequested = false;
                if (this.isOnline) await this._onOnline();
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
    reserveDraftTimestamp() {
        this._lastDraftTimestamp = Math.max(Date.now(), (this._lastDraftTimestamp || 0) + 1);
        return this._lastDraftTimestamp;
    }

    async saveDraft(projectId, data, message, replayUnconfirmed = false, capturedAt) {
        const draft = {
            id: this._uuid(),
            message: message || "Offline save",
            data: data,
            timestamp:
                Number.isSafeInteger(capturedAt) && Number.isFinite(new Date(capturedAt).getTime())
                    ? capturedAt
                    : this.reserveDraftTimestamp(),
            status: "pending",
            sha: null,
            ...(replayUnconfirmed ? { replayUnconfirmed: true } : {})
        };

        const saved = await this.storage.addCommitDraft(projectId, draft);

        if (!saved) {
            return { saved: false, reason: "cap" };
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
    async _queueProjectOperation(projectId, operation) {
        const previous = this._projectOperations.get(projectId) || Promise.resolve();
        const current = previous.catch(() => {}).then(operation);
        this._projectOperations.set(projectId, current);
        try {
            return await current;
        } finally {
            if (this._projectOperations.get(projectId) === current)
                this._projectOperations.delete(projectId);
        }
    }

    async commitAfterPending(projectId, repoName, key, commit, saveOffline) {
        const captures = (this._saveCaptures ??= new Map());
        let capture = captures.get(projectId);
        if (!capture) {
            capture = { next: 0, latestOffline: 0, pending: new Set(), active: 0 };
            captures.set(projectId, capture);
        }
        const order = ++capture.next;
        capture.active++;
        try {
            return await this._commitCaptured(
                projectId,
                repoName,
                key,
                commit,
                saveOffline,
                capture,
                order
            );
        } finally {
            if (--capture.active === 0) captures.delete(projectId);
        }
    }

    async _commitCaptured(projectId, repoName, key, commit, saveOffline, capture, order) {
        if (!this.isOnline || navigator.onLine === false) {
            const binding = this.storage.data?.Projects?.[projectId]?.GitRepoData;
            if (key && binding?.repoName && binding.repoName !== repoName) return false;
            const write = Promise.resolve(saveOffline()).then(saved => {
                if (saved) capture.latestOffline = Math.max(capture.latestOffline, order);
                return saved;
            });
            capture.pending.add(write);
            try {
                return await write;
            } finally {
                capture.pending.delete(write);
            }
        }
        return this._queueProjectOperation(projectId, async () => {
            const superseded = async () => {
                while (capture.pending.size > 0) await Promise.allSettled(capture.pending);
                return capture.latestOffline > order;
            };
            if (await superseded()) return { error: "SAVE_SUPERSEDED" };
            const project = this.storage.data?.Projects?.[projectId];
            if (!project) return { error: "PROJECT_MISSING" };
            const binding = project.GitRepoData;
            if (key && binding?.repoName && binding.repoName !== repoName) return false;
            const repo = binding?.repoName || repoName;
            const hashedKey = binding?.hashedKey || key;
            if (!this.isOnline || !hashedKey || this._hasPendingRepo(projectId))
                return saveOffline();

            const isCurrent = () =>
                this.storage.data?.Projects?.[projectId] === project &&
                project.GitRepoData?.repoName === binding?.repoName &&
                project.GitRepoData?.hashedKey === binding?.hashedKey;
            while (isCurrent() && project.commitDrafts?.some(draft => draft.status === "pending")) {
                const result = await this._syncPending(projectId, repo, hashedKey);
                if (await superseded()) return { error: "SAVE_SUPERSEDED" };
                if (!result.success || !this.isOnline) return saveOffline();
            }
            if (!isCurrent()) return false;
            return commit(repo, hashedKey);
        });
    }

    async syncPending(projectId, repoName, hashedKey) {
        const project = this.storage.data?.Projects?.[projectId];
        const binding = project?.GitRepoData;
        return this._queueProjectOperation(projectId, () => {
            if (
                this.storage.data?.Projects?.[projectId] !== project ||
                project?.GitRepoData?.repoName !== binding?.repoName ||
                project?.GitRepoData?.hashedKey !== binding?.hashedKey
            ) {
                return { success: false, synced: 0, error: "project_changed" };
            }
            return this._syncPending(projectId, repoName, hashedKey);
        });
    }

    async _syncPending(projectId, repoName, hashedKey) {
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
            const drafts = (project?.commitDrafts || [])
                .filter(d => d.status === "pending")
                .sort((a, b) => a.timestamp - b.timestamp); // oldest first

            for (const draft of drafts) {
                if (draft.replayUnconfirmed) {
                    return { success: false, synced: syncedCount, error: "EDIT_UNCONFIRMED" };
                }
                if (
                    this.storage.data?.Projects?.[projectId] !== project ||
                    project.GitRepoData?.repoName !== gitData?.repoName ||
                    project.GitRepoData?.hashedKey !== gitData?.hashedKey ||
                    !project.commitDrafts?.includes(draft)
                ) {
                    return { success: false, synced: syncedCount, error: "project_changed" };
                }
                const result = await new Promise(resolve => {
                    this.server.editProject(repo, key, draft.data, draft.message, resolve, true);
                });

                if (result?.error === "EDIT_UNCONFIRMED") {
                    draft.replayUnconfirmed = true;
                    await this.storage.save();
                }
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
        const cached = this.storage.getCachedCommits(projectId);
        const commitsBySha = new Map(cached.map(commit => [commit.sha, commit]));

        const drafts = (this.storage.data?.Projects?.[projectId]?.commitDrafts || []).map(d => {
            // Acknowledging an upload without a verified SHA keeps its snapshot local.
            const commit = d.sha ? commitsBySha.get(d.sha) : undefined;
            return {
                sha: d.sha || null,
                message: d.message,
                date: commit?.date || new Date(d.timestamp).toISOString(),
                status:
                    d.status === "pending"
                        ? hasPendingRepo
                            ? "pending-repo"
                            : "pending"
                        : "synced",
                draftId: d.id,
                projectData: d.data
            };
        });

        const commits = cached.map(c => ({
            ...c,
            status: "synced"
        }));

        // Combine drafts and cached commits. De-duplicate by sha if both exist.
        const shaMap = new Map();
        [...drafts, ...commits].forEach(item => {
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
