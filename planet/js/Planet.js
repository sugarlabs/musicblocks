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

   _, setCookie, getCookie, StringHelper, ProjectStorage, ServerInterface,
   Converter, SaveInterface, LocalPlanet, GlobalPlanet,
   NetworkMonitor, OfflineCommitManager
*/
/*
   exported

   Planet
*/

class Planet {
    constructor(isMusicBlocks, storage) {
        this.LocalPlanet = null;
        this.GlobalPlanet = null;
        this.ProjectStorage = null;
        this.ServerInterface = null;
        this.Converter = null;
        this.SaveInterface = null;
        this.LocalStorage = storage;
        this.ConnectedToServer = null;
        this.TagsManifest = null;
        this._manifestRequestId = 0;
        this._reconnectRetriesLeft = 0;
        this._reconnectRetryTimer = null;
        this.IsMusicBlocks = isMusicBlocks;
        this.UserIDCookie = "UserID";
        this.UserID = null;
        this.loadProjectFromData = null;
        this.loadNewProject = null;
        this.planetClose = null;
        this.oldCurrentProjectID = null;
        this._pendingOpen = null;
        this.loadProjectFromFile = null;
    }

    prepareUserID() {
        let id = getCookie(this.UserIDCookie);

        if (id === "") {
            id = this.ProjectStorage.generateID();
            setCookie(this.UserIDCookie, id, 3650);
        }

        this.UserID = id;
    }

    open(image) {
        if (this.LocalPlanet === null) {
            // The list is only made once the server answers, so show it then.
            this._pendingOpen = { image, projectID: this._currentProjectID() };
            console.warn("Local Planet unavailable");
        } else {
            this.LocalPlanet.setCurrentProjectImage(image);
            this.LocalPlanet.updateProjects();
            this.oldCurrentProjectID = this.ProjectStorage.getCurrentProjectID();
        }
    }

    saveLocally(data, image) {
        this.ProjectStorage.saveLocally(data, image);
    }

    saveThumbnail(image, projectId) {
        return Promise.resolve(this.ProjectStorage.saveThumbnail(image, projectId)).then(res => {
            if (
                this.LocalPlanet &&
                typeof document !== "undefined" &&
                this.ProjectStorage.data?.Projects?.[projectId] !== undefined
            ) {
                const cardimg = document.getElementById(`local-project-image-${projectId}`);
                if (cardimg) {
                    if (typeof image === "string" && image.trim().length > 0) {
                        cardimg.src = image;
                    } else if (image === null) {
                        cardimg.src = this.ProjectStorage.ImageDataURL;
                    }
                }
            }
            return res;
        });
    }

    setAnalyzeProject(func) {
        this.analyzeProject = func;
    }

    setLoadProjectFromData(func) {
        this.loadProjectFromData = func;
    }

    setPlanetClose(func) {
        this.planetClose = func;
    }

    setLoadNewProject(func) {
        this.loadNewProject = func;
    }

    setLoadProjectFromFile(func) {
        this.loadProjectFromFile = func;
    }

    setOnConverterLoad(func) {
        this.onConverterLoad = func;
    }

    openProjectFromPlanet(id, error) {
        this.GlobalPlanet.openGlobalProject(id, error);
    }

    /**
     * Posts the git state of a project to the parent window so that
     * GitDropdownUI can update the "My Project" menu and Time Travel option.
     *
     * Called whenever the active project changes inside the planet iframe
     * (openProject from local planet, or after fork/remix from global planet).
     *
     * @param {string} id - ProjectStorage project ID
     */
    _postGitState(id) {
        try {
            const project = this.ProjectStorage.data.Projects[id];
            const gitData = project && project.GitRepoData;
            const repoName = gitData ? gitData.repoName || "" : "";
            // Prefer the key stored directly in GitRepoData (set by gitDropdown),
            // then fall back to the ServerInterface per-repo key (set by fork/publish).
            const hashedKey = repoName
                ? gitData.hashedKey || localStorage.getItem("mb_git_key_" + repoName) || ""
                : "";
            // Our own origin, not "*": this message carries the repo key, and "*"
            // would hand it to whatever page the planet frame is embedded in.
            window.parent.postMessage(
                {
                    type: "MB_GIT_STATE",
                    repoName,
                    hashedKey,
                    projectId: id,
                    // Send the human-readable project name so the toolbar tooltip
                    // always shows the name the user gave (e.g. "Checking Planet Updates")
                    // rather than the sanitised repo slug.
                    projectName: project ? project.ProjectName || "" : ""
                },
                window.location.origin
            );
        } catch (e) {
            console.debug("[Planet] Could not post git state:", e);
        }
    }

    showNewProjectConfirmation() {
        // Remove existing confirmation if one is already open
        const existing = document.getElementById("new-project-confirmation");
        if (existing) existing.remove();

        // Request platformColor from the parent window via postMessage
        // instead of directly accessing window.parent.platformColor.
        const colors = window._mbPlatformColor || {
            header: "#8bc34a",
            aux: "#f0f4c3",
            background: "#ffffff"
        };

        // Overlay to block interaction behind the modal
        const overlay = document.createElement("div");
        overlay.id = "new-project-confirmation";
        overlay.style.position = "fixed";
        overlay.style.top = "0";
        overlay.style.left = "0";
        overlay.style.width = "100%";
        overlay.style.height = "100%";
        overlay.style.backgroundColor = "rgba(0, 0, 0, 0.4)";
        overlay.style.zIndex = "9999";
        overlay.style.display = "flex";
        overlay.style.alignItems = "center";
        overlay.style.justifyContent = "center";

        // Modal container
        const modal = document.createElement("div");
        modal.style.borderRadius = "8px";
        modal.style.padding = "24px";
        modal.style.width = "400px";
        modal.style.maxWidth = "90%";
        modal.style.textAlign = "left";
        modal.style.fontFamily = "sans-serif";
        modal.style.backgroundColor = colors.dialogueBox;
        modal.style.color = colors.textColor;
        modal.style.boxShadow = "0 4px 8px rgba(0, 0, 0, 0.3)";

        // Title
        const title = document.createElement("h4");
        title.textContent = _("New Project");
        title.style.fontSize = "24px";
        title.style.margin = "0 0 16px 0";
        title.style.color = colors.headingColor;
        modal.appendChild(title);

        // Message
        const message = document.createElement("p");
        message.textContent = _("Unsaved changes will be lost. Are you sure?");
        message.style.fontSize = "16px";
        message.style.marginBottom = "24px";
        message.style.color = colors.textColor;
        modal.appendChild(message);

        // Button container
        const buttonContainer = document.createElement("div");
        buttonContainer.style.display = "flex";
        buttonContainer.style.justifyContent = "flex-start";

        // Confirm button
        const confirmBtn = document.createElement("button");
        confirmBtn.textContent = _("Confirm");
        confirmBtn.style.backgroundColor = colors.blueButton;
        confirmBtn.style.color = colors.blueButtonText;
        confirmBtn.style.border = "none";
        confirmBtn.style.borderRadius = "4px";
        confirmBtn.style.padding = "8px 16px";
        confirmBtn.style.fontWeight = "bold";
        confirmBtn.style.cursor = "pointer";
        confirmBtn.style.marginRight = "16px";
        confirmBtn.addEventListener("click", () => {
            overlay.remove();
            // Tell the parent window (gitDropdown) that git state is being cleared
            // so it can reset its repo/key tracking and prefetch cache immediately.
            try {
                window.parent.postMessage({ type: "MB_NEW_PROJECT" }, window.location.origin);
            } catch (e) {
                /* ignore cross-origin */
            }
            this.loadNewProject();
        });

        // Cancel button
        const cancelBtn = document.createElement("button");
        cancelBtn.textContent = _("Cancel");
        cancelBtn.style.backgroundColor = colors.cancelButton;
        cancelBtn.style.color = "black";
        cancelBtn.style.border = "none";
        cancelBtn.style.borderRadius = "4px";
        cancelBtn.style.padding = "8px 16px";
        cancelBtn.style.fontWeight = "bold";
        cancelBtn.style.cursor = "pointer";
        cancelBtn.addEventListener("click", () => {
            overlay.remove();
        });

        buttonContainer.appendChild(confirmBtn);
        buttonContainer.appendChild(cancelBtn);
        modal.appendChild(buttonContainer);
        overlay.appendChild(modal);

        // Click on overlay background to dismiss
        overlay.addEventListener("click", e => {
            if (e.target === overlay) {
                overlay.remove();
            }
        });

        document.body.appendChild(overlay);
    }

    _startReconnectRecovery() {
        this._finishReconnectRecovery();
        this._reconnectRetriesLeft = 2;
        this._attemptReconnectRecovery();
    }

    _finishReconnectRecovery() {
        this._reconnectRetriesLeft = 0;

        if (this._reconnectRetryTimer !== null) {
            clearTimeout(this._reconnectRetryTimer);
            this._reconnectRetryTimer = null;
        }
    }

    _scheduleReconnectRetry() {
        if (this._reconnectRetriesLeft <= 0 || this._reconnectRetryTimer !== null) {
            return;
        }

        const delay = 2000 * (3 - this._reconnectRetriesLeft);
        this._reconnectRetriesLeft--;

        this._reconnectRetryTimer = setTimeout(() => {
            this._reconnectRetryTimer = null;

            // A future online transition will start a new recovery cycle.
            if (this.OfflineCommitManager?.isOnline === false) {
                this._reconnectRetriesLeft = 0;
                return;
            }

            this._attemptReconnectRecovery();
        }, delay);
    }

    _attemptReconnectRecovery() {
        let recovered = false;

        if (this.GlobalPlanet && typeof this.GlobalPlanet.recoverFromOffline === "function") {
            recovered = this.GlobalPlanet.recoverFromOffline();
        }

        if (recovered) return;

        if (this.ConnectedToServer) {
            // Preserve loaded pages and scroll position when the list is healthy.
            // Keep recovery available if a pending list request fails later.
            if (!this.GlobalPlanet?.isLoadingProjects) {
                this._finishReconnectRecovery();
            }
            return;
        }

        this.ServerInterface.getTagManifest(data => {
            if (!data || !data.success) {
                if (!this.ConnectedToServer) this._scheduleReconnectRetry();
                return;
            }

            if (this.ConnectedToServer) return;

            // A successful recovery invalidates older startup responses.
            ++this._manifestRequestId;

            if (!this.LocalPlanet) {
                this.initPlanets(data);
                return;
            }

            this.ConnectedToServer = true;
            this.TagsManifest = data.data;
            this.LocalPlanet.Publisher?.recoverFromOffline();

            if (this.GlobalPlanet) this.GlobalPlanet.destroy();

            this.GlobalPlanet = new GlobalPlanet(this);
            this.GlobalPlanet.init();
        });
    }

    async init() {
        this.StringHelper = new StringHelper(this);
        this.StringHelper.init();
        this.ProjectStorage = new ProjectStorage(this);
        await this.ProjectStorage.init();
        this.prepareUserID();
        this.ServerInterface = new ServerInterface(this);
        this.ServerInterface.init();

        // Wire up offline commit management
        if (typeof OfflineCommitManager !== "undefined" && typeof NetworkMonitor !== "undefined") {
            this.OfflineCommitManager = new OfflineCommitManager(
                this.ProjectStorage,
                this.ServerInterface,
                () => this._startReconnectRecovery(),
                () => {
                    if (this.ConnectedToServer) {
                        this.GlobalPlanet?.refreshProjects();
                    }
                }
            );
            this.ServerInterface.attachOfflineManager(this.OfflineCommitManager);
        } else {
            console.warn("[Planet] OfflineCommitManager not available — offline commits disabled.");
        }

        document.getElementById("close-planet").addEventListener("click", evt => {
            this.closeButton();
        });

        document.getElementById("planet-open-file").addEventListener("click", evt => {
            this.loadProjectFromFile();
        });

        document.getElementById("planet-new-project").addEventListener("click", evt => {
            this.showNewProjectConfirmation();
        });

        // Listen for MB_GIT_CREATED messages from gitDropdown.js (parent window).
        // When the user creates a save spot from the toolbar, we:
        //   1. Rename the local project to the display name chosen by the user.
        //   2. Record GitRepoData so the project is linked to its GitHub repo.
        //   3. Refresh the local planet cards.
        window.addEventListener("message", async e => {
            if (!e.data) return;
            // Only process messages from the same origin (the parent Music Blocks page).
            if (e.origin !== window.location.origin) return;

            // ── Git state sync from gitDropdown ──────────────────────────
            if (e.data.type === "MB_GIT_CREATED") {
                const id = e.data.projectId || this.ProjectStorage.getCurrentProjectID();
                if (!id) return;
                const { repoName, hashedKey, displayName, description } = e.data;
                if (displayName) {
                    await this.ProjectStorage.renameProject(id, displayName);
                }
                await this.ProjectStorage.addGitRepoData(
                    id,
                    repoName,
                    description || "",
                    [],
                    hashedKey || ""
                );
                // Fire _postGitState only after IndexedDB has been updated so
                // MB_GIT_STATE carries the real key, not a stale empty value.
                this._postGitState(id);
                if (this.LocalPlanet) this.LocalPlanet.updateProjects();
                return;
            }

            if (e.data.type === "MB_GIT_UPDATED" && e.source === window.parent) {
                if (typeof e.data.repoName === "string" && e.data.repoName) {
                    this.ServerInterface.refreshProjectGallery(e.data.repoName);
                }
                return;
            }

            // ── Offline commit — save draft when server is unreachable ────
            // Posted by gitDropdown.js when it detects the backend is down.
            // Payload: { type, projectId, repoName, hashedKey, projectData, commitMessage }
            if (e.data.type === "MB_OFFLINE_COMMIT") {
                const { projectId, repoName, hashedKey, projectData, commitMessage } = e.data;
                const id = projectId || this.ProjectStorage.getCurrentProjectID();
                if (!id || !this.ServerInterface) {
                    e.source?.postMessage(
                        {
                            type: "MB_OFFLINE_COMMIT_RESULT",
                            success: false,
                            error: "NO_PROJECT_ID"
                        },
                        window.location.origin
                    );
                    return;
                }
                this.ServerInterface.commitProject(
                    id,
                    repoName,
                    hashedKey,
                    projectData,
                    commitMessage,
                    result => {
                        try {
                            e.source?.postMessage(
                                { type: "MB_OFFLINE_COMMIT_RESULT", ...result },
                                window.location.origin
                            );
                        } catch (_) {
                            /* cross-origin guard */
                        }
                    },
                    true // forceOffline = true
                );
                return;
            }

            // ── Offline repo creation — queue while server is unreachable ─
            // Posted by gitDropdown.js's _doCreate() when offline.
            // Payload: { type, projectId, projectName, description, tags, creatorName, thumbnail, repoName }
            if (e.data.type === "MB_OFFLINE_CREATE") {
                const { projectName, description, tags, creatorName, thumbnail, repoName } = e.data;
                const id = e.data.projectId || this.ProjectStorage.getCurrentProjectID();
                if (!id || !this.OfflineCommitManager) {
                    e.source?.postMessage(
                        {
                            type: "MB_OFFLINE_CREATE_RESULT",
                            success: false,
                            error: "NO_PROJECT_OR_MANAGER"
                        },
                        window.location.origin
                    );
                    return;
                }
                try {
                    const result = await this.OfflineCommitManager.queueRepoCreation(id, {
                        projectName,
                        description,
                        tags: tags || [],
                        creatorName,
                        thumbnail,
                        repoName
                    });
                    // Persist the git repo data so _postGitState reports the offline repo name
                    if (result.success) {
                        await this.ProjectStorage.addGitRepoData(
                            id,
                            result.repository,
                            description || "",
                            tags || [],
                            ""
                        );
                        this._postGitState(id);
                        if (this.LocalPlanet) this.LocalPlanet.updateProjects();
                    }
                    e.source?.postMessage(
                        { type: "MB_OFFLINE_CREATE_RESULT", ...result },
                        window.location.origin
                    );
                } catch (err) {
                    e.source?.postMessage(
                        { type: "MB_OFFLINE_CREATE_RESULT", success: false, error: String(err) },
                        window.location.origin
                    );
                }
                return;
            }

            // ── Local history request — for offline history panel ─────────
            // Posted by gitDropdown.js's _showHistoryPanel() when the prefetch fails.
            // Payload: { type, projectId, repoName }
            if (e.data.type === "MB_GET_LOCAL_HISTORY") {
                const id = e.data.projectId || this.ProjectStorage.getCurrentProjectID();
                if (!id || !this.OfflineCommitManager) {
                    e.source?.postMessage(
                        {
                            type: "MB_LOCAL_HISTORY_RESULT",
                            success: true,
                            data: [],
                            isOffline: true
                        },
                        window.location.origin
                    );
                    return;
                }
                const history = this.OfflineCommitManager.getLocalHistory(id);
                e.source?.postMessage(
                    {
                        type: "MB_LOCAL_HISTORY_RESULT",
                        success: true,
                        data: history,
                        isOffline: true
                    },
                    window.location.origin
                );
                return;
            }

            if (e.data.type === "MB_KEEP_UNCONFIRMED_LOCAL" && e.source === window.parent) {
                const { projectId, kind } = e.data;
                if (
                    projectId !== this.ProjectStorage.getCurrentProjectID() ||
                    !["create", "edit"].includes(kind)
                )
                    return;
                try {
                    const kept = await this.OfflineCommitManager?.keepUnconfirmedLocal(
                        projectId,
                        e.data
                    );
                    if (kept) {
                        this._postGitState(projectId);
                        this.LocalPlanet?.updateProjects();
                        window.parent.postMessage(
                            { type: "MB_SYNC_COMPLETE", synced: 0 },
                            window.location.origin
                        );
                        await this.OfflineCommitManager.triggerSync();
                        return;
                    }
                } catch (error) {
                    console.warn("[Planet] Could not keep the unconfirmed save locally:", error);
                }
                window.parent.postMessage(
                    { type: "MB_SYNC_RECOVERY_FAILED", projectId },
                    window.location.origin
                );
                return;
            }

            // ── Trigger active sync — posted when online connectivity is confirmed ─
            if (e.data.type === "MB_TRIGGER_SYNC") {
                if (this.OfflineCommitManager) {
                    this.OfflineCommitManager.triggerSync();
                }
                return;
            }
        });

        const requestId = ++this._manifestRequestId;

        this.ServerInterface.getTagManifest(data => {
            if (requestId !== this._manifestRequestId || this.ConnectedToServer) return;

            this.initPlanets(data);
        });
    }

    async closeButton() {
        // Closed before the server answered, so don't show the list later.
        this._pendingOpen = null;
        const currentProjectID = this.ProjectStorage.getCurrentProjectID();
        const projectMissing =
            currentProjectID === undefined ||
            currentProjectID === null ||
            (Boolean(this.ProjectStorage.data?.Projects) &&
                this.ProjectStorage.data.Projects[currentProjectID] === undefined);

        if (projectMissing) {
            try {
                window.parent.postMessage({ type: "MB_NEW_PROJECT" }, window.location.origin);
            } catch (e) {
                /* ignore cross-origin */
            }
            this.loadNewProject();
        } else if (currentProjectID !== this.oldCurrentProjectID) {
            const data = await this.ProjectStorage.getCurrentProjectData();
            if (typeof this._postGitState === "function") {
                this._postGitState(currentProjectID);
            }
            this.loadProjectFromData(data);
        } else this.planetClose();
    }

    initPlanets(tags) {
        const status = tags.success || false;
        this.ConnectedToServer = status;
        if (status) this.TagsManifest = tags.data;

        this.Converter = new Converter(this);
        this.Converter.init();
        this.onConverterLoad();
        this.SaveInterface = new SaveInterface(this);
        this.SaveInterface.init();
        this.LocalPlanet = new LocalPlanet(this);
        this.LocalPlanet.init();
        if (this.GlobalPlanet) this.GlobalPlanet.destroy();
        this.GlobalPlanet = new GlobalPlanet(this);
        this.GlobalPlanet.init();

        // The Planet may have been opened while this was waiting for the server.
        // Skip it if another project was opened since, so its screenshot isn't used.
        if (this._pendingOpen) {
            const { image, projectID } = this._pendingOpen;
            this._pendingOpen = null;
            if (projectID === this._currentProjectID()) this.open(image);
        }
    }

    _currentProjectID() {
        return this.ProjectStorage ? this.ProjectStorage.getCurrentProjectID() : null;
    }
}

// sync the dark mode of the planet with the main page and themePreference
document.addEventListener("DOMContentLoaded", function () {
    let themes = ["light", "dark", "highcontrast"];
    for (let i = 0; i < themes.length; i++) {
        if (themes[i] === localStorage.getItem("themePreference")) {
            document.body.classList.add(themes[i]);
        } else {
            document.body.classList.remove(themes[i]);
        }
    }
});

/* istanbul ignore next */
if (typeof module !== "undefined" && module.exports) {
    module.exports = { Planet };
}
