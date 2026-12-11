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

   jQuery, LocalCard, Publisher, _
*/
/*
   exported

   LocalPlanet
*/

const LOCAL_SORT_ORDERS = ["RECENT", "OLDEST", "ALPHABETICAL", "ALPHABETICAL_DESC"];
const LOCAL_SORT_STORAGE_KEY = "musicblocks-local-sort";

class LocalPlanet {
    constructor(Planet) {
        this.Planet = Planet;
        this.CookieDuration = 3650;
        this.ProjectTable = null;
        this.projects = null;
        this.DeleteModalID = null;
        this.Publisher = null;
        this.currentProjectImage = null;
        this.currentProjectID = null;
        this.searchString = "";
        this.sortOrder = "RECENT";
    }

    _normalizeSortOrder(order) {
        return LOCAL_SORT_ORDERS.includes(order) ? order : "RECENT";
    }

    _flushPendingRenames() {
        if (!Array.isArray(this.projects)) return;
        for (let i = 0; i < this.projects.length; i++) {
            const [projectId, card] = this.projects[i];
            if (!card || !card._renameTimers || !card._renameTimers[projectId]) {
                continue;
            }
            clearTimeout(card._renameTimers[projectId]);
            delete card._renameTimers[projectId];

            const input = document.getElementById(`local-project-input-${projectId}`);
            if (!input) continue;

            if (this.ProjectTable && this.ProjectTable[projectId]) {
                this.ProjectTable[projectId].ProjectName = input.value;
            }
            if (
                this.Planet.ProjectStorage &&
                typeof this.Planet.ProjectStorage.renameProject === "function"
            ) {
                this.Planet.ProjectStorage.renameProject(projectId, input.value);
            }
        }
    }

    setSortOrder(order) {
        this.sortOrder = this._normalizeSortOrder(order);
        try {
            if (typeof localStorage !== "undefined") {
                localStorage.setItem(LOCAL_SORT_STORAGE_KEY, this.sortOrder);
            }
        } catch (_err) {
            // Best-effort persistence: ignore storage restrictions.
        }
        const sortSelect = document.getElementById("local-sort-select");
        if (sortSelect && sortSelect.value !== this.sortOrder) {
            sortSelect.value = this.sortOrder;
        }
        this._flushPendingRenames();
        this.updateProjects();
    }

    updateProjects() {
        jQuery(".tooltipped").tooltip("remove");
        this.refreshProjectArray();
        this.initCards();
        this.renderAllProjects();
        this.filterProjects(this.searchString);
    }

    setCurrentProjectImage(image) {
        this.currentProjectImage =
            typeof image === "string" && image.trim().length > 0 ? image : null;
        this.currentProjectID = this.Planet.ProjectStorage.getCurrentProjectID();
    }

    refreshProjectArray() {
        this.projects = [];

        for (const project in this.ProjectTable) {
            if (Object.prototype.hasOwnProperty.call(this.ProjectTable, project)) {
                this.projects.push([project, null]);
            }
        }

        const getModified = id => Number(this.ProjectTable[id]?.DateLastModified) || 0;
        const getName = id => String(this.ProjectTable[id]?.ProjectName || "");

        this.projects.sort((a, b) => {
            const modDiffDesc = getModified(b[0]) - getModified(a[0]);
            switch (this.sortOrder) {
                case "OLDEST":
                    return getModified(a[0]) - getModified(b[0]);
                case "ALPHABETICAL":
                    return (
                        getName(a[0]).localeCompare(getName(b[0]), undefined, {
                            sensitivity: "base"
                        }) || modDiffDesc
                    );
                case "ALPHABETICAL_DESC":
                    return (
                        getName(b[0]).localeCompare(getName(a[0]), undefined, {
                            sensitivity: "base"
                        }) || modDiffDesc
                    );
                case "RECENT":
                default:
                    return modDiffDesc;
            }
        });
    }

    initCards() {
        for (let i = 0; i < this.projects.length; i++) {
            const Planet = this.Planet;
            this.projects[i][1] = new LocalCard(Planet);
            this.projects[i][1].init(this.projects[i][0]);
        }
    }

    renderAllProjects() {
        document.getElementById("local-projects").innerHTML = "";

        let index = -1;
        for (let i = 0; i < this.projects.length; i++) {
            this.projects[i][1].render();
            if (this.projects[i][0] === this.currentProjectID) index = i;
        }

        if (index !== -1 && this.currentProjectImage) {
            const projectId = this.projects[index][0];
            const existingPersisted = this.ProjectTable?.[projectId]?.ProjectImage;
            const hasPersistedImage =
                typeof existingPersisted === "string" && existingPersisted.trim().length > 0;

            if (!hasPersistedImage) {
                const id = `local-project-image-${projectId}`;

                const cardimg = document.getElementById(id);
                if (cardimg) {
                    cardimg.src = this.currentProjectImage;
                }
            }
        }

        jQuery(".tooltipped").tooltip({ delay: 50 });
    }

    filterProjects(query) {
        this.searchString = query.trim().toLowerCase();

        let matchCount = 0;

        for (let i = 0; i < this.projects.length; i++) {
            const id = this.projects[i][0];

            const projectName = String(this.ProjectTable[id]?.ProjectName || "").toLowerCase();

            const input = document.getElementById(`local-project-input-${id}`);

            if (!input) continue;

            const card = input.closest(".col");

            if (!card) continue;

            const matches = projectName.includes(this.searchString);

            card.style.display = matches ? "" : "none";

            if (matches) matchCount++;
        }

        const emptyState = document.getElementById("local-search-empty");

        if (emptyState) {
            emptyState.hidden = this.searchString === "" || matchCount > 0;
        }
    }

    initDeleteModal() {
        const t = this;

        document.getElementById("deleter-button").addEventListener(
            "click",

            function (evt) {
                if (t.DeleteModalID !== null) {
                    t.Planet.ProjectStorage.deleteProject(t.DeleteModalID);
                }
            }
        );
    }

    openDeleteModal(id) {
        this.DeleteModalID = id;
        const name = this.ProjectTable[id].ProjectName;
        document.getElementById("deleter-title").textContent = name;
        document.getElementById("deleter-name").textContent = name;
        jQuery("#deleter").modal("open");
    }

    async openProject(id) {
        this.currentProjectImage = null;
        const Planet = this.Planet;

        try {
            await Planet.ProjectStorage.setCurrentProjectID(id);
        } catch (e) {
            // Best-effort: if the selection cannot be persisted (e.g. storage is
            // full), keep it in memory so edits still target `id` and open the
            // project anyway. Only the persisted pointer stays stale.
            console.error("[LocalPlanet] Failed to persist the current project selection:", e);
            if (Planet.SaveInterface && Planet.SaveInterface.showToast) {
                Planet.SaveInterface.showToast(
                    _("Project opened, but the current selection could not be saved."),
                    true
                );
            }
        }

        // Guard against overlapping opens: if a newer selection changed the
        // current project while this open was awaiting its save, this open is
        // stale. Loading here would show one project's data while
        // CurrentProject points at another, and later edits (saved via
        // saveLocally without an explicit id) would be written to the wrong project.
        if (Planet.ProjectStorage.getCurrentProjectID() !== id) return;

        // Notify the parent window of the new project's git state so that
        // the "My Project" toolbar menu (gitDropdownUI) shows Time Travel
        // when the opened project has a GitHub save spot.
        if (typeof Planet._postGitState === "function") {
            Planet._postGitState(id);
        }
        Planet.loadProjectFromData(this.ProjectTable[id].ProjectData);
    }

    async mergeProject(id) {
        const Planet = this.Planet;
        const d = await Planet.ProjectStorage.getCurrentProjectData();

        if (d === null) {
            await Planet.ProjectStorage.initialiseNewProject();
            Planet.loadProjectFromData(this.ProjectTable[id].ProjectData);
        } else Planet.loadProjectFromData(this.ProjectTable[id].ProjectData, true);
    }

    init() {
        const Planet = this.Planet;

        try {
            if (typeof localStorage !== "undefined") {
                const savedSort = localStorage.getItem(LOCAL_SORT_STORAGE_KEY);
                if (savedSort) {
                    this.sortOrder = this._normalizeSortOrder(savedSort);
                }
            }
        } catch (_err) {
            // Ignore storage access errors in restricted contexts.
        }

        this.ProjectTable = Planet.ProjectStorage.data.Projects;
        this.refreshProjectArray();
        this.initDeleteModal();
        this.Publisher = new Publisher(Planet);
        this.Publisher.init();

        const localSearch = document.getElementById("local-search");

        if (localSearch) {
            localSearch.addEventListener("input", evt => {
                this.filterProjects(evt.target.value);
            });
        }

        const localSort = document.getElementById("local-sort-select");

        if (localSort) {
            localSort.value = this.sortOrder;
            localSort.addEventListener("change", evt => {
                this.setSortOrder(evt.target.value);
            });
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { LocalPlanet };
}
