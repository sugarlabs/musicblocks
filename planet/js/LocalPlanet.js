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
        this.folders = null;
        this.projectFolderIds = new Map();
        this.folderFilter = "";
        this.folderSavePending = false;
    }

    updateProjects() {
        jQuery(".tooltipped").tooltip("remove");
        this.refreshProjectArray();
        this.initCards();
        this.renderAllProjects();
        this.renderFolderControls();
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

        this.projects.sort((a, b) => {
            return (
                this.ProjectTable[b[0]].DateLastModified - this.ProjectTable[a[0]].DateLastModified
            );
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

            const folderId = this.projectFolderIds.get(id) ?? "unfiled";
            const matchesFolder = !this.folderFilter || this.folderFilter === folderId;
            const matches = matchesFolder && projectName.includes(this.searchString);

            card.style.display = matches ? "" : "none";

            if (matches) matchCount++;
        }

        const emptyState = document.getElementById("local-search-empty");

        if (emptyState) {
            const isFiltering = this.searchString !== "" || this.folderFilter !== "";
            emptyState.hidden = !isFiltering || matchCount > 0;
            emptyState.textContent = this.searchString
                ? _("No projects match your search.")
                : _("No projects in this folder.");
        }
    }

    setProjectFolders(folders) {
        this.folders = folders.sort((a, b) => a.name.localeCompare(b.name));
        this.projectFolderIds = new Map(
            this.folders.flatMap(folder => folder.projectIds.map(id => [id, folder.id]))
        );
        if (
            this.folderFilter !== "unfiled" &&
            !this.folders.some(folder => folder.id === this.folderFilter)
        ) {
            this.folderFilter = "";
        }
    }

    renderFolderControls() {
        if (!this.folderControls || this.folders === null) return;
        const { root, filter, add, rename, remove, save } = this.folderControls;
        const options = () => this.folders.map(folder => new Option(folder.name, folder.id));
        root.hidden = false;
        filter.replaceChildren(
            new Option(_("All projects"), ""),
            new Option(_("Unfiled"), "unfiled"),
            ...options()
        );
        filter.value = this.folderFilter;
        const canEdit = this.folders.some(folder => folder.id === this.folderFilter);
        filter.disabled = this.folderSavePending;
        add.disabled = this.folderSavePending;
        rename.disabled = !canEdit || this.folderSavePending;
        remove.disabled = !canEdit || this.folderSavePending;
        save.disabled = this.folderSavePending;

        for (const [projectId] of this.projects) {
            const select = document.getElementById(`local-project-folder-${projectId}`);
            if (!select) continue;
            select.closest("label").hidden = this.folders.length === 0;
            select.replaceChildren(new Option(_("Unfiled"), ""), ...options());
            select.value = this.projectFolderIds.get(projectId) ?? "";
            select.disabled = this.folderSavePending;
        }
    }

    async changeProjectFolders(change) {
        if (this.folderSavePending) return false;
        this.folderSavePending = true;
        this.renderFolderControls();
        try {
            this.setProjectFolders(await change());
            return true;
        } catch (error) {
            this.Planet.SaveInterface.showToast(error.message, true);
            return false;
        } finally {
            this.folderSavePending = false;
            this.renderFolderControls();
            this.filterProjects(this.searchString);
        }
    }

    initFolderControls() {
        const root = document.getElementById("local-folder-controls");
        if (!root) return;
        const get = id => document.getElementById(`local-folder-${id}`);
        const filter = get("filter");
        const add = get("add");
        const rename = get("rename");
        const remove = get("remove");
        const form = get("form");
        const name = get("name");
        const save = get("save");
        const storage = this.Planet.ProjectStorage;
        this.folderControls = { root, filter, add, rename, remove, save };

        let editingFolder = null;
        const openForm = folder => {
            editingFolder = folder?.id ?? null;
            name.value = folder?.name ?? "";
            form.hidden = false;
            name.focus();
        };
        const closeForm = () => {
            form.hidden = true;
            const target = editingFolder === null ? add : rename;
            (target.disabled ? add : target).focus();
        };
        filter.addEventListener("change", () => {
            this.folderFilter = filter.value;
            form.hidden = true;
            this.renderFolderControls();
            this.filterProjects(this.searchString);
        });
        add.addEventListener("click", () => openForm(null));
        rename.addEventListener("click", () => {
            openForm(this.folders.find(folder => folder.id === this.folderFilter));
        });
        get("cancel").addEventListener("click", closeForm);
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (
                await this.changeProjectFolders(() =>
                    storage.saveProjectFolder(name.value, editingFolder)
                )
            ) {
                closeForm();
            }
        });
        remove.addEventListener("click", async () => {
            if (!window.confirm(_("Remove this folder? Its projects will become unfiled."))) return;
            if (
                await this.changeProjectFolders(() =>
                    storage.removeProjectFolder(this.folderFilter)
                )
            ) {
                form.hidden = true;
                filter.focus();
            }
        });
        document.getElementById("local-projects").addEventListener("change", async event => {
            const select = event.target;
            const projectId = select.dataset.projectFolder;
            if (projectId === undefined) return;
            const folderId = select.value;
            if (
                await this.changeProjectFolders(() =>
                    storage.moveProjectToFolder(projectId, folderId)
                )
            ) {
                if (this.folderFilter && folderId !== this.folderFilter) filter.focus();
                else select.focus();
            }
        });

        return storage
            .getProjectFolders()
            .then(folders => {
                this.setProjectFolders(folders);
                this.renderFolderControls();
                this.filterProjects(this.searchString);
            })
            .catch(() => {
                this.Planet.SaveInterface.showToast(_("Could not load project folders."), true);
            });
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
        this.initFolderControls();
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { LocalPlanet };
}
