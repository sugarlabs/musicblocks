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

        // Replay and foreground saves share a single queue per project.
        this._projectOperations = new Map();
        this._saveSequence = 0;
        this._draftOrders = new Map();
        this._draftWrites = new Map();
        this._pendingStatusWrites = new Map();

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

        // result.repository should equal pendingCreation.repoName (same name we sent).
        // In the rare case GitHub appended a UUID suffix (name conflict), we update
        // GitRepoData with the actual name the server returned.
        const actualRepoName = result.repository;
        const realKey = result.key;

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
        await this.storage.clearPendingRepoCreation(projectId);

        // All drafts (including the first) are pushed as proper named commits
        // via syncPending — do NOT mark any draft as synced here.
        // The repo was initialised with the project's stored data; the student's
        // offline commits will appear in the timeline with their original messages.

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
                        const result = await this._createPendingRepo(id, pending);
                        syncedCount += result?.synced || 0;
                        if (!this._hasPendingRepo(id)) publishedCount++;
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
                const project = this.storage.data.Projects[id];
                if (!project || this._hasPendingRepo(id)) continue;

                const hasPending = (project.commitDrafts || []).some(d => d.status === "pending");
                if (
                    !hasPending &&
                    !this._pendingStatusWrites.has(id) &&
                    !this._projectOperations.has(id)
                )
                    continue;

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
                this._notifyEditor({ type: "MB_SYNC_COMPLETE", synced: syncedCount });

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
    async saveDraft(
        projectId,
        data,
        message,
        order = this.reserveSave(),
        reconcileBeforeRetry = false,
        repoName
    ) {
        const draft = {
            id: this._uuid(),
            message: message || "Offline save",
            data: data,
            timestamp: order,
            status: "pending",
            sha: null
        };
        if (reconcileBeforeRetry) draft.reconcileBeforeRetry = true;
        if (repoName) draft.repoName = repoName;

        this._draftOrders.set(draft.id, order);
        let saved;
        try {
            const write = this.storage.addCommitDraft(projectId, draft);
            this._draftWrites.set(draft.id, { projectId, order, write });
            saved = await write;
        } catch (error) {
            if (!this._pendingDraftIds(projectId).has(draft.id)) this._draftOrders.delete(draft.id);
            throw error;
        } finally {
            this._draftWrites.delete(draft.id);
        }

        if (!saved) {
            this._draftOrders.delete(draft.id);
            return {
                saved: false,
                reason: this.storage.data?.Projects?.[projectId] ? "cap" : "missing"
            };
        }

        if (!reconcileBeforeRetry) this._scheduleDraftReplay();
        console.debug(`[OfflineCommitManager] Draft saved for project ${projectId}:`, draft.id);
        return { saved: true };
    }

    // A failed status write blocks uploads but must still allow local drafts.
    async _queueProjectOperation(projectId, operation, onFlushFailure) {
        const previous = this._projectOperations.get(projectId) || Promise.resolve();
        const current = previous
            .catch(() => {})
            .then(async () => {
                try {
                    await this._flushSaveStatus(projectId);
                } catch (error) {
                    if (onFlushFailure) return onFlushFailure(error);
                    throw error;
                }
                return operation();
            });
        this._projectOperations.set(projectId, current);
        try {
            return await current;
        } finally {
            if (this._projectOperations.get(projectId) === current) {
                this._projectOperations.delete(projectId);
            }
        }
    }

    // ProjectStorage saves the entire project list. Another tab can restore an
    // older copy of a draft without its in-flight flag during an upload.
    _replayKey(projectId, draft) {
        return "mbGitReplay:" + projectId + ":" + draft.id;
    }

    _clearReplay(projectId, draft) {
        if (!draft.attemptId) return;
        try {
            const key = this._replayKey(projectId, draft);
            if (localStorage.getItem(key) === draft.attemptId) localStorage.removeItem(key);
        } catch (_) {
            // A remaining marker conservatively requires reconciliation.
        }
    }

    // Only a known outcome for this exact attempt can release a restored
    // barrier. A retry of the same draft gets a fresh attempt ID.
    async _flushSaveStatus(projectId) {
        const prefix = "mbGitFinishedIntent:" + projectId;
        const receipts = new Map();
        try {
            const keys = [prefix];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key?.startsWith(prefix + ":")) keys.push(key);
            }
            for (const key of keys) {
                const raw = localStorage.getItem(key);
                if (!raw) continue;
                try {
                    const receipt = raw.startsWith("{")
                        ? JSON.parse(raw)
                        : { id: raw, outcome: "remove" };
                    if (receipt.projectId !== undefined && receipt.projectId !== projectId)
                        continue;
                    receipts.set(this._receiptKey(projectId, receipt), { key, raw, receipt });
                } catch (_) {
                    // A malformed receipt cannot confirm an upload.
                }
            }
        } catch (_) {
            // Disabled storage must not discard an in-memory outcome.
        }
        const pending = this._pendingStatusWrites.get(projectId);
        if (pending) {
            const key = this._receiptKey(projectId, pending);
            const stored = receipts.get(key);
            receipts.set(key, {
                ...(stored?.receipt.outcome === pending.outcome ? stored : {}),
                receipt: pending
            });
        }
        // A retry may clear an older attempt before a later synced receipt can match.
        const orderedReceipts = [...receipts.values()].sort(
            (a, b) =>
                Number(a.receipt.outcome === "synced") - Number(b.receipt.outcome === "synced")
        );
        let backup;
        for (const { key, raw, receipt } of orderedReceipts) {
            const drafts = this.storage.data?.Projects?.[projectId]?.commitDrafts;
            if (!receipt?.id || !["remove", "reject", "synced", "retry"].includes(receipt.outcome))
                continue;
            const draft = drafts?.find(
                d =>
                    d.id === receipt.id &&
                    d.status === "pending" &&
                    ((d.reconcileBeforeRetry && d.attemptId === receipt.attemptId) ||
                        (!d.attemptId &&
                            receipt.attemptId &&
                            localStorage.getItem(this._replayKey(projectId, d)) ===
                                receipt.attemptId))
            );
            const synced =
                receipt.outcome === "synced" &&
                drafts?.some(
                    d =>
                        d.id === receipt.id &&
                        d.status === "synced" &&
                        (d.attemptId === receipt.attemptId ||
                            (!d.attemptId &&
                                localStorage.getItem(this._replayKey(projectId, d)) ===
                                    receipt.attemptId))
                );
            // Another tab may still restore the matching intent. Retain its
            // receipt until that attempt is present, or this tab must flush it.
            if (
                !draft &&
                !synced &&
                !receipt.historyChanged &&
                !(pending?.id === receipt.id && pending?.attemptId === receipt.attemptId)
            ) {
                if (receipt.outcome === "retry" && key && raw && this.storage.get) {
                    try {
                        if (backup === undefined)
                            backup = await this.storage.get(this.storage.BackupStorageKey);
                        const stillPending = backup?.Projects?.[projectId]?.commitDrafts?.some(
                            d =>
                                d.id === receipt.id &&
                                d.status === "pending" &&
                                (d.attemptId
                                    ? d.reconcileBeforeRetry && d.attemptId === receipt.attemptId
                                    : localStorage.getItem(this._replayKey(projectId, d)) ===
                                      receipt.attemptId)
                        );
                        if (!stillPending && localStorage.getItem(key) === raw)
                            localStorage.removeItem(key);
                    } catch (_) {
                        // Keep the receipt if the backup could not be checked.
                    }
                }
                continue;
            }
            if (draft && receipt.outcome === "reject") {
                receipt.historyChanged = true;
            } else if (draft) {
                if (receipt.outcome === "remove") drafts.splice(drafts.indexOf(draft), 1);
                else {
                    delete draft.reconcileBeforeRetry;
                    delete draft.attemptId;
                    if (receipt.outcome === "synced") {
                        draft.status = "synced";
                        if (receipt.repoName) draft.repoName = receipt.repoName;
                        if (receipt.sha) draft.sha = receipt.sha;
                        receipt.historyChanged = true;
                    }
                }
            }
            this._pendingStatusWrites.set(projectId, receipt);
            backup = undefined;
            const backupWritten = await this.storage.save({
                ...receipt,
                projectId,
                replayKey: this._replayKey(projectId, receipt),
                journaled: Boolean(key && raw)
            });
            if (receipt.outcome === "reject") this._draftOrders.delete(receipt.id);
            this._pendingStatusWrites.delete(projectId);
            if (receipt.outcome === "retry" || backupWritten !== false) {
                this._clearReplay(projectId, receipt);
            }
            if (backupWritten !== false && key && raw) {
                try {
                    if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
                } catch (_) {
                    // A stale receipt cannot match another attempt.
                }
            }
            if (receipt.historyChanged)
                this._notifyEditor({ type: "MB_HISTORY_CHANGED", projectId });
        }
    }

    _notifyEditor(message) {
        try {
            window.parent?.postMessage(message, window.location.origin);
        } catch (_) {
            // A closed editor cannot change the outcome of a completed upload.
        }
    }

    _receiptKey(projectId, receipt) {
        return (
            "mbGitFinishedIntent:" + projectId + ":" + receipt.id + ":" + (receipt.attemptId || "")
        );
    }

    // The request order survives an asynchronous online-to-offline fallback.
    reserveSave() {
        const projects = this.storage.data?.Projects;
        if (projects) {
            for (const project of Object.values(projects)) {
                if (
                    !project ||
                    typeof project !== "object" ||
                    Array.isArray(project) ||
                    !Array.isArray(project.commitDrafts)
                )
                    continue;
                for (const draft of project.commitDrafts) {
                    if (Number.isFinite(draft?.timestamp))
                        this._saveSequence = Math.max(this._saveSequence, draft.timestamp);
                }
            }
        }
        this._saveSequence = Math.max(Date.now(), this._saveSequence + 1);
        return this._saveSequence;
    }

    _pendingDraftIds(projectId) {
        return new Set(
            (this.storage.data?.Projects?.[projectId]?.commitDrafts || [])
                .filter(draft => draft.status === "pending")
                .map(draft => draft.id)
        );
    }

    hasUnconfirmedWrite(projectId) {
        return (
            this.storage.data?.Projects?.[projectId]?.commitDrafts?.some(
                draft => draft.status === "pending" && draft.reconcileBeforeRetry
            ) || false
        );
    }

    _compareDrafts(a, b) {
        return a.timestamp - b.timestamp;
    }

    // Saving the intent can merge in work from another tab after we selected
    // the queue. Check the merged list immediately before either kind of PUT.
    _hasEarlierDraft(project, current, repo) {
        return project.commitDrafts.some(
            other =>
                other.id !== current.id &&
                other.status === "pending" &&
                (!other.repoName || other.repoName === repo) &&
                (other.reconcileBeforeRetry || this._compareDrafts(other, current) < 0)
        );
    }

    // Called inside the project queue. A reload during dispatch must see the
    // same barrier as an interrupted replay, including the original snapshot.
    async dispatchOnline(projectId, data, message, order, send, repoName) {
        const project = this.storage.data.Projects[projectId];
        if (!project) throw new Error("Unknown project");
        const drafts = (project.commitDrafts ??= []);
        this._historyRequests?.delete(projectId);
        const intent = {
            id: this._uuid(),
            attemptId: this._uuid(),
            data,
            message,
            timestamp: order,
            status: "pending",
            reconcileBeforeRetry: true,
            sha: null
        };
        if (repoName) intent.repoName = repoName;
        // Reserve enough space to replace this marker with either terminal
        // receipt (remove or retry), even if the origin hits quota during PUT.
        const receiptKey = this._receiptKey(projectId, intent);
        try {
            localStorage.setItem(
                receiptKey,
                JSON.stringify(this._makeReceipt(projectId, intent, "pending"))
            );
        } catch (error) {
            throw Object.assign(new Error(error.message || "Could not reserve save receipt"), {
                beforeDispatch: true,
                cause: error
            });
        }
        this._draftOrders.set(intent.id, order);
        drafts.push(intent);
        const remove = () => {
            project.commitDrafts = project.commitDrafts.filter(draft => draft.id !== intent.id);
            this._draftOrders.delete(intent.id);
        };
        try {
            await this.storage.save({ projectId, ...intent, outcome: "pending" });
        } catch (error) {
            remove();
            if (error?.code === "SAVE_REPOSITORY_CHANGED") {
                // Storage rejected the attempt before writing either snapshot.
                localStorage.removeItem(receiptKey);
                return { success: false, error: error.code };
            }
            try {
                await this._persistOutcome(projectId, intent, "remove");
            } catch (_) {
                // The pending receipt retains the known pre-dispatch outcome.
            }
            throw Object.assign(new Error(error.message || "Could not store save intent"), {
                beforeDispatch: true,
                cause: error
            });
        }
        if (
            this.storage.data.Projects[projectId] !== project ||
            !project.commitDrafts?.includes(intent)
        ) {
            this._draftOrders.delete(intent.id);
            try {
                await this._persistOutcome(projectId, intent, "remove");
            } catch (_) {
                // The receipt preserves the cancellation if the backup write failed.
            }
            throw new Error("Project changed before upload");
        }
        let result;
        if (
            this.isOnline &&
            navigator.onLine !== false &&
            !this._hasEarlierDraft(project, intent, repoName || project.GitRepoData?.repoName)
        ) {
            try {
                result = await send();
            } catch (_) {
                result = { uncertain: true };
            }
            if (!result || result.uncertain) {
                try {
                    localStorage.removeItem(receiptKey);
                } catch (_) {
                    // A pending marker never confirms an upload.
                }
                if (
                    this.storage.data.Projects[projectId] !== project ||
                    !project.commitDrafts?.includes(intent)
                )
                    return { success: false, uncertain: true, error: "LOCAL_COPY_NOT_KEPT" };
                return { success: true, offline: true, uncertain: true };
            }
        }
        if (!result || result.skipped) {
            delete intent.reconcileBeforeRetry;
            result = { success: true, offline: true };
        } else {
            remove();
        }
        const durable = await this._persistOutcome(
            projectId,
            intent,
            result.offline ? "retry" : "remove",
            true,
            result.success === true && !result.offline
        );
        if (
            result.offline &&
            (this.storage.data.Projects[projectId] !== project ||
                !project.commitDrafts?.includes(intent))
        )
            return { success: false, error: "LOCAL_COPY_NOT_KEPT" };
        if (result.offline && durable) this._scheduleDraftReplay();
        return durable ? result : { ...result, cleanupPending: true };
    }

    _scheduleDraftReplay() {
        if (!this.isOnline || navigator.onLine === false) return;
        // Do not wait for replay from a save that can still hold its queue slot.
        clearTimeout(this._retryTimer);
        this._retryTimer = setTimeout(() => {
            this.triggerSync().catch(error => {
                if (typeof ErrorHandler !== "undefined")
                    ErrorHandler.recoverable(error, { operation: "gitRetrySave" });
            });
        }, 0);
    }

    _makeReceipt(projectId, draft, outcome) {
        return {
            projectId,
            id: draft.id,
            attemptId: draft.attemptId,
            replayKey: this._replayKey(projectId, draft),
            outcome,
            sha: draft.sha,
            repoName: draft.repoName
        };
    }

    async _persistOutcome(projectId, draft, outcome, online = false, confirmed = false) {
        const receipt = this._makeReceipt(projectId, draft, outcome);
        if (outcome === "reject") receipt.historyChanged = true;
        this._pendingStatusWrites.set(projectId, receipt);
        const key = this._receiptKey(projectId, receipt);
        let journaled = false;
        try {
            localStorage.setItem(key, JSON.stringify(receipt));
            journaled = true;
        } catch (_) {
            // The in-memory barrier still prevents uploads until cleanup succeeds.
        }
        if (confirmed) {
            // A remote acknowledgement must reach the editor even when IndexedDB is stalled.
            Promise.resolve()
                .then(() => this.storage.save({ ...receipt, journaled }))
                .then(backupWritten => {
                    if (this._pendingStatusWrites.get(projectId) === receipt)
                        this._pendingStatusWrites.delete(projectId);
                    if (backupWritten !== false) {
                        this._clearReplay(projectId, draft);
                        if (journaled) localStorage.removeItem(key);
                    }
                })
                .catch(() => {
                    // Retry cleanup in the project queue before any later upload.
                });
            return journaled;
        }
        try {
            const recorded = { ...receipt, journaled };
            const backupWritten =
                outcome === "synced"
                    ? await this.storage.updateDraftStatus(
                          projectId,
                          draft.id,
                          "synced",
                          draft.sha || null,
                          recorded
                      )
                    : await this.storage.save(recorded);
            this._pendingStatusWrites.delete(projectId);
            // An unsent or definitively failed replay is safe to retry with a new attempt.
            if (outcome === "retry" || backupWritten !== false) this._clearReplay(projectId, draft);
            if (backupWritten !== false && journaled) {
                try {
                    localStorage.removeItem(key);
                } catch (_) {
                    // Recovery can apply the same receipt again.
                }
            }
            return true;
        } catch (error) {
            try {
                if (!journaled) localStorage.setItem(key, JSON.stringify(receipt));
                if (online) return true;
            } catch (_) {
                // Keep the in-memory persistence barrier if both stores fail.
                if (online) return false;
            }
            throw error;
        }
    }

    // Include earlier requests that fell back to a draft while this operation waited.
    async _includeEarlierDrafts(projectId, pending, order) {
        // ProjectStorage exposes a draft to replay only after persisting it.
        const writes = [...this._draftWrites.values()]
            .filter(draft => draft.projectId === projectId && draft.order < order)
            .map(draft => draft.write);
        if (writes.length) await Promise.allSettled(writes);
        for (const id of this._pendingDraftIds(projectId)) {
            if (this._draftOrders.get(id) < order) pending.add(id);
        }
    }

    // Preflight storage writes can merge in older drafts from another tab.
    _includeMergedEarlierDrafts(projectId, pending, order, repoName) {
        const previousSize = pending.size;
        const project = this.storage.data?.Projects?.[projectId];
        for (const draft of project?.commitDrafts || []) {
            if (
                draft.status === "pending" &&
                !draft.reconcileBeforeRetry &&
                (!draft.repoName || draft.repoName === repoName) &&
                (this._draftOrders.get(draft.id) ?? draft.timestamp) < order
            )
                pending.add(draft.id);
        }
        return pending.size > previousSize;
    }

    async commitAfterPending(
        projectId,
        repoName,
        hashedKey,
        commit,
        order = this.reserveSave(),
        fallback,
        destinationMatches = () => true
    ) {
        const pending = this._pendingDraftIds(projectId);
        return this._queueProjectOperation(
            projectId,
            async () => {
                await this._includeEarlierDrafts(projectId, pending, order);
                if (!destinationMatches()) {
                    return { success: false, error: "SAVE_REPOSITORY_CHANGED" };
                }
                while (pending.size > 0) {
                    let result;
                    try {
                        result = await this._syncPending(
                            projectId,
                            repoName,
                            hashedKey,
                            pending,
                            destinationMatches
                        );
                    } catch (error) {
                        if (fallback) return fallback(error);
                        throw error;
                    }
                    if (result.synced > 0) {
                        this._notifyEditor({ type: "MB_SYNC_COMPLETE", synced: result.synced });
                    }
                    if (result.success) break;
                    if (!destinationMatches() || result.error === "SAVE_REPOSITORY_CHANGED")
                        return { success: false, error: "SAVE_REPOSITORY_CHANGED" };
                    if (
                        result.error === "EARLIER_SAVE_PENDING" &&
                        this._includeMergedEarlierDrafts(
                            projectId,
                            pending,
                            order,
                            repoName ||
                                this.storage.data?.Projects?.[projectId]?.GitRepoData?.repoName
                        )
                    )
                        continue;
                    const error = new Error(result.error || "Pending saves could not sync");
                    if (result.uncertain) error.uncertain = true;
                    error.status = result.status;
                    if (fallback) return fallback(error);
                    throw error;
                }
                return destinationMatches()
                    ? commit()
                    : { success: false, error: "SAVE_REPOSITORY_CHANGED" };
            },
            fallback && (error => fallback(error, true))
        );
    }

    async syncPending(projectId, repoName, hashedKey) {
        const order = this.reserveSave();
        const pending = this._pendingDraftIds(projectId);
        const project = this.storage.data?.Projects?.[projectId];
        const expectedRepo = project?.GitRepoData?.repoName;
        const expectedKey = project?.GitRepoData?.hashedKey;
        const destinationMatches = () =>
            this.storage.data?.Projects?.[projectId] === project &&
            project?.GitRepoData?.repoName === expectedRepo &&
            project?.GitRepoData?.hashedKey === expectedKey;
        let synced = 0;
        try {
            while (true) {
                const result = await this._queueProjectOperation(projectId, async () => {
                    await this._includeEarlierDrafts(projectId, pending, order);
                    return this._syncPending(
                        projectId,
                        repoName,
                        hashedKey,
                        pending,
                        destinationMatches
                    );
                });
                synced += result.synced || 0;
                if (result.error !== "EARLIER_SAVE_PENDING" || !destinationMatches())
                    return synced ? { ...result, synced } : result;

                if (
                    !this._includeMergedEarlierDrafts(
                        projectId,
                        pending,
                        order,
                        repoName || expectedRepo
                    )
                )
                    return { ...result, synced };
            }
        } catch (error) {
            if (synced > 0) this._notifyEditor({ type: "MB_SYNC_COMPLETE", synced });
            throw error;
        }
    }

    async _syncPending(projectId, repoName, hashedKey, pending, destinationMatches = () => true) {
        // Fall back to GitRepoData if explicit values not provided
        const gitData = this.storage.data?.Projects?.[projectId]?.GitRepoData;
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

        let syncedCount = 0;

        try {
            const project = this.storage.data?.Projects?.[projectId];
            const drafts = (project?.commitDrafts || [])
                .filter(d => d.status === "pending" && pending.has(d.id))
                .sort((a, b) => this._compareDrafts(a, b));

            if (!drafts.length) return { success: true, synced: 0 };
            for (let draft of drafts) {
                if (!destinationMatches()) {
                    return {
                        success: false,
                        synced: syncedCount,
                        error: "SAVE_REPOSITORY_CHANGED"
                    };
                }
                if (draft.repoName && draft.repoName !== repo) {
                    continue;
                }
                const replayKey = this._replayKey(projectId, draft);
                let attempt = localStorage.getItem(replayKey);
                if (!attempt && draft.reconcileBeforeRetry && this.storage.refreshDraftAttempt) {
                    draft = await this.storage.refreshDraftAttempt(projectId, draft);
                    if (!destinationMatches())
                        return {
                            success: false,
                            synced: syncedCount,
                            error: "SAVE_REPOSITORY_CHANGED"
                        };
                    if (!draft || draft.status === "synced") {
                        this._historyRequests?.delete(projectId);
                        this._notifyEditor({ type: "MB_HISTORY_CHANGED", projectId });
                        continue;
                    }
                    if (draft.status !== "pending") continue;
                    attempt = localStorage.getItem(replayKey);
                }
                if (attempt) {
                    draft.attemptId = attempt;
                    draft.reconcileBeforeRetry = true;
                }
                const reconcile = draft.reconcileBeforeRetry === true;
                if (!reconcile) {
                    const attemptId = this._uuid();
                    // Reserve space for the confirmed repo and a SHA before the PUT.
                    const reservation = this._makeReceipt(
                        projectId,
                        { ...draft, attemptId, repoName: repo, sha: "0".repeat(64) },
                        "pending"
                    );
                    localStorage.setItem(
                        this._receiptKey(projectId, reservation),
                        JSON.stringify(reservation)
                    );
                    draft.reconcileBeforeRetry = true;
                    draft.attemptId = attemptId;
                    let owner;
                    try {
                        localStorage.setItem(replayKey, draft.attemptId);
                        await this.storage.save();
                        owner = localStorage.getItem(replayKey);
                    } catch (error) {
                        delete draft.reconcileBeforeRetry;
                        try {
                            await this._persistOutcome(projectId, draft, "retry");
                        } catch (_) {
                            // Retain the outcome in the receipt or in-memory persistence barrier.
                        }
                        throw error;
                    }
                    if (!this.isOnline || navigator.onLine === false) {
                        delete draft.reconcileBeforeRetry;
                        await this._persistOutcome(projectId, draft, "retry");
                        return {
                            success: false,
                            synced: syncedCount,
                            error: "ERROR_CONNECTION_FAILURE"
                        };
                    }
                    if (
                        this.storage.data.Projects[projectId] !== project ||
                        !project.commitDrafts?.includes(draft)
                    ) {
                        delete draft.reconcileBeforeRetry;
                        await this._persistOutcome(projectId, draft, "retry");
                        return { success: false, synced: syncedCount, error: "PROJECT_CHANGED" };
                    }
                    if (owner !== draft.attemptId) {
                        localStorage.removeItem(this._receiptKey(projectId, reservation));
                        if (owner) {
                            draft.attemptId = owner;
                            await this.storage.save();
                        }
                        return {
                            success: false,
                            synced: syncedCount,
                            uncertain: true,
                            error: "REPLAY_CHANGED"
                        };
                    }
                }
                if (!reconcile && this._hasEarlierDraft(project, draft, repo)) {
                    delete draft.reconcileBeforeRetry;
                    await this._persistOutcome(projectId, draft, "retry");
                    return { success: false, synced: syncedCount, error: "EARLIER_SAVE_PENDING" };
                }
                if (
                    !destinationMatches() ||
                    (draft.repoName &&
                        this.storage.data?.Projects?.[projectId]?.GitRepoData?.repoName !== repo)
                ) {
                    if (!reconcile) {
                        delete draft.reconcileBeforeRetry;
                        await this._persistOutcome(projectId, draft, "retry");
                    }
                    return {
                        success: false,
                        synced: syncedCount,
                        error: "DRAFT_REPOSITORY_CHANGED"
                    };
                }
                const result = await new Promise((resolve, reject) => {
                    if (reconcile) {
                        Promise.resolve(
                            this.server.reconcileEditProject(repo, draft.data, resolve)
                        ).catch(reject);
                    } else {
                        Promise.resolve(
                            this.server.editProject(
                                repo,
                                key,
                                draft.data,
                                draft.message,
                                resolve,
                                true
                            )
                        ).catch(reject);
                    }
                });

                if (!result || !result.success) {
                    if (result && !result.uncertain && !reconcile) {
                        if (result.status === 400) {
                            // Keep the refused snapshot locally before allowing newer saves.
                            await this._persistOutcome(projectId, draft, "reject");
                            this._draftOrders.delete(draft.id);
                            this._notifyEditor({ type: "MB_HISTORY_CHANGED", projectId });
                            continue;
                        }
                        delete draft.reconcileBeforeRetry;
                        await this._persistOutcome(projectId, draft, "retry");
                    }
                    console.warn(
                        `[OfflineCommitManager] Sync failed on draft ${draft.id}:`,
                        result?.error
                    );
                    return {
                        success: false,
                        synced: syncedCount,
                        error: result?.error || "edit_failed",
                        ...(result?.status ? { status: result.status } : {}),
                        ...(result?.uncertain ? { uncertain: true } : {})
                    };
                }

                // An older history response cannot account for this snapshot.
                this._historyRequests?.delete(projectId);
                draft.repoName = repo;
                draft.status = "synced";
                if (result.sha) draft.sha = result.sha;
                syncedCount++;
                this._draftOrders.delete(draft.id);
                await this._persistOutcome(projectId, draft, "synced");
                console.debug(
                    `[OfflineCommitManager] Synced draft ${draft.id} (${syncedCount}/${drafts.length})`
                );
            }

            this.refreshCache(projectId, repo).catch(error =>
                console.warn("[OfflineCommitManager] History cache refresh failed:", error)
            );

            return { success: true, synced: syncedCount };
        } catch (error) {
            if (syncedCount > 0) {
                this._notifyEditor({ type: "MB_SYNC_COMPLETE", synced: syncedCount });
            }
            throw error;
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
        const project = this.storage.data?.Projects?.[projectId];
        const binding = project?.GitRepoData?.repoName;
        const repo = repoName || binding;
        if (binding && binding !== repo) return;
        const currentBinding = () =>
            this.storage.data?.Projects?.[projectId] === project &&
            project?.GitRepoData?.repoName === binding;

        // Don't try to fetch from GitHub if the repo hasn't been created yet
        if (!repo || this._hasPendingRepo(projectId)) return;

        this._historyRequests ??= new Map();
        const request = {};
        this._historyRequests.set(projectId, request);
        const result = await new Promise((resolve, reject) => {
            Promise.resolve(this.server.getCommitHistory(repo, resolve)).catch(reject);
        });
        if (this._historyRequests.get(projectId) !== request || !currentBinding()) return;

        if (!result || !result.success || !Array.isArray(result.data)) return;

        const metaOnly = result.data.slice(0, 3).map(c => ({
            sha: c.sha,
            message: c.message || c.commit?.message || "",
            author: c.author || c.commit?.author?.name || "",
            date: c.date || c.commit?.author?.date || new Date().toISOString()
        }));

        await this.storage.setCachedCommits(projectId, metaOnly, repo);
        if (this._historyRequests.get(projectId) !== request || !currentBinding()) return;

        // Synced drafts represented by the history just cached would show twice in the
        // offline timeline (PUT /edit returns no sha to match them by), each keeping a full
        // project copy. The cache holds only the newest 3 commits, so older synced drafts are
        // never matched and stay as the offline record of those saves.
        await this.storage.removeSyncedDrafts(projectId, metaOnly, repo);

        console.debug(
            `[OfflineCommitManager] Cache refreshed for ${repo}: ${metaOnly.length} commits`
        );
    }

    // ── Teardown ──────────────────────────────────────────────────────────

    /** Removes event listeners. Call if the Planet iframe is torn down. */
    destroy() {
        clearTimeout(this._retryTimer);
        this._monitor.destroy();
    }
}

// Export for Jest tests
if (typeof module !== "undefined" && module.exports) {
    module.exports = OfflineCommitManager;
}
