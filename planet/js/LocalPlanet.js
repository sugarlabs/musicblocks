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

   jQuery, LocalCard, Publisher, ZipHelper, _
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
        document.getElementById("local-projects").replaceChildren();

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

    _notify(message, isError = false) {
        if (
            this.Planet.SaveInterface &&
            typeof this.Planet.SaveInterface.showToast === "function"
        ) {
            this.Planet.SaveInterface.showToast(message, isError);
        }
    }

    _getZipHelper() {
        if (typeof ZipHelper !== "undefined") {
            return ZipHelper;
        }
        if (typeof require === "function") {
            return require("./ZipHelper");
        }
        throw new Error("ZipHelper is not available");
    }

    _sanitizeBackupFilename(name, usedNames) {
        const raw = typeof name === "string" ? name.trim() : "";
        const safeChars = Array.from(raw, ch => (ch.charCodeAt(0) < 32 ? "_" : ch)).join("");
        let base = safeChars
            .replace(/[\\/:*?"<>|]+/g, "_")
            .replace(/^\.+|\.+$/g, "")
            .trim();
        if (!base) {
            base = "project";
        }
        let candidate = `${base}.tb`;
        let counter = 2;
        while (usedNames.has(candidate.toLowerCase())) {
            candidate = `${base} (${counter}).tb`;
            counter++;
        }
        usedNames.add(candidate.toLowerCase());
        return candidate;
    }

    async _parseBackupFile(file) {
        const zipHelper = this._getZipHelper();
        let bytes = null;
        if (typeof file.arrayBuffer === "function") {
            bytes = new Uint8Array(await file.arrayBuffer());
        }
        const isZip =
            (bytes &&
                bytes.length >= 4 &&
                bytes[0] === 0x50 &&
                bytes[1] === 0x4b &&
                (bytes[2] === 0x03 || bytes[2] === 0x05)) ||
            (typeof file.name === "string" && file.name.toLowerCase().endsWith(".zip"));

        if (isZip) {
            if (!bytes) {
                throw new Error("Unable to read ZIP backup");
            }
            const entries = await zipHelper.parseZip(bytes);
            const entryMap = new Map();
            let manifestEntry = null;
            for (const entry of entries) {
                entryMap.set(entry.name, entry.data);
                if (entry.name.toLowerCase() === "manifest.json") {
                    manifestEntry = entry;
                }
            }
            if (manifestEntry) {
                const manifest = JSON.parse(zipHelper.decodeUtf8(manifestEntry.data));
                if (manifest && typeof manifest === "object" && Array.isArray(manifest.projects)) {
                    manifest.projects = manifest.projects.map(proj => {
                        if (
                            proj &&
                            typeof proj === "object" &&
                            proj.ProjectData === undefined &&
                            typeof proj.file === "string" &&
                            entryMap.has(proj.file)
                        ) {
                            return Object.assign({}, proj, {
                                ProjectData: zipHelper.decodeUtf8(entryMap.get(proj.file))
                            });
                        }
                        return proj;
                    });
                }
                return manifest;
            }
            const filteredEntries = entries
                .map(entry => ({
                    entry,
                    normalizedPath: entry.name.replace(/\\/g, "/")
                }))
                .filter(({ normalizedPath }) => {
                    const baseName = normalizedPath.split("/").pop();
                    return (
                        Boolean(baseName) &&
                        !normalizedPath.endsWith("/") &&
                        !normalizedPath.startsWith("__MACOSX/") &&
                        !baseName.startsWith("._")
                    );
                });

            const {
                projects: repoProjects,
                consumedEntries,
                decodeError: repoDecodeError
            } = this._extractRepoZipProjects(filteredEntries, zipHelper, file.name);

            const projects = [...repoProjects];
            for (const { entry, normalizedPath } of filteredEntries) {
                if (consumedEntries.has(entry)) {
                    continue;
                }
                const baseName = normalizedPath.split("/").pop();
                if (!/\.(tb|json)$/i.test(baseName)) {
                    continue;
                }
                const decoded = zipHelper.decodeUtf8(entry.data);
                if (baseName.toLowerCase() === "metadata.json") {
                    // Skip non-project metadata values (including objects and null) while
                    // preserving valid block arrays stored in a file named metadata.json.
                    try {
                        const parsed = JSON.parse(decoded);
                        if (!Array.isArray(parsed)) {
                            continue;
                        }
                    } catch {
                        // Let malformed JSON pass through to ProjectStorage so skipped counts stay accurate.
                    }
                }
                projects.push({
                    ProjectName: baseName.replace(/\.(tb|json)$/i, ""),
                    ProjectData: decoded,
                    ProjectImage: null
                });
            }
            if (projects.length === 0 && repoDecodeError) {
                throw repoDecodeError;
            }
            return {
                format: "musicblocks-planet-backup",
                version: 1,
                projects
            };
        }

        const rawText =
            typeof file.text === "function" ? await file.text() : zipHelper.decodeUtf8(bytes);
        return JSON.parse(rawText);
    }

    /**
     * Extracts Global Planet repo ZIP entries (`projectData.json` + optional sibling
     * `metaData.json`) into normalized backup project records, returning `{ projects, consumedEntries }`
     * so standalone project entries in the same archive can still be imported alongside them.
     */
    _extractRepoZipProjects(filteredEntries, zipHelper, archiveName) {
        const splitPath = normalizedPath => {
            const slash = normalizedPath.lastIndexOf("/");
            return {
                dir: slash === -1 ? "" : normalizedPath.slice(0, slash),
                baseName: slash === -1 ? normalizedPath : normalizedPath.slice(slash + 1)
            };
        };

        const projectDataItems = filteredEntries.filter(
            ({ normalizedPath }) =>
                splitPath(normalizedPath).baseName.toLowerCase() === "projectdata.json"
        );
        const consumedEntries = new Set();
        if (projectDataItems.length === 0) {
            return { projects: [], consumedEntries };
        }

        const metaByDir = new Map();
        const metaEntriesByDir = new Map();
        for (const { entry, normalizedPath } of filteredEntries) {
            const { dir, baseName } = splitPath(normalizedPath);
            if (baseName.toLowerCase() !== "metadata.json") {
                continue;
            }
            let parsedMeta;
            try {
                parsedMeta = JSON.parse(zipHelper.decodeUtf8(entry.data));
            } catch {
                // Consume malformed companion JSON rather than importing it as standalone project data.
                if (!metaEntriesByDir.has(dir)) {
                    metaEntriesByDir.set(dir, []);
                }
                metaEntriesByDir.get(dir).push(entry);
                continue;
            }
            // Leave block-array entries named metadata.json unconsumed so the standalone loop imports them.
            if (Array.isArray(parsedMeta)) {
                continue;
            }
            if (!metaEntriesByDir.has(dir)) {
                metaEntriesByDir.set(dir, []);
            }
            metaEntriesByDir.get(dir).push(entry);
            if (!metaByDir.has(dir) && parsedMeta && typeof parsedMeta === "object") {
                metaByDir.set(dir, parsedMeta);
            }
        }

        const fatalUtf8 =
            typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8", { fatal: true }) : null;
        const fallbackFromArchive =
            typeof archiveName === "string" && archiveName.trim().length > 0
                ? archiveName.replace(/\.zip$/i, "").trim()
                : "";

        let decodeError = null;
        const projects = projectDataItems
            .map(({ entry, normalizedPath }) => {
                consumedEntries.add(entry);
                const { dir } = splitPath(normalizedPath);
                const dirMetaEntries = metaEntriesByDir.get(dir);
                if (dirMetaEntries) {
                    for (const metaEntry of dirMetaEntries) {
                        consumedEntries.add(metaEntry);
                    }
                }
                let decodedData;
                try {
                    decodedData = fatalUtf8
                        ? fatalUtf8.decode(entry.data)
                        : zipHelper.decodeUtf8(entry.data);
                } catch (err) {
                    decodeError = decodeError || err;
                    return null;
                }
                const meta = metaByDir.get(dir) || null;
                const rawName = meta && (meta.projectName || meta.ProjectName || meta.name);
                const folderName = dir ? dir.split("/").pop().trim() : "";
                const projectName =
                    typeof rawName === "string" && rawName.trim().length > 0
                        ? rawName.trim()
                        : folderName || fallbackFromArchive || "My Project";

                const rawImage = meta && (meta.ProjectImage || meta.projectImage || meta.thumbnail);
                const projectImage =
                    typeof rawImage === "string" && rawImage.trim() ? rawImage : null;

                const record = {
                    ProjectName: projectName,
                    ProjectData: decodedData,
                    ProjectImage: projectImage
                };

                const timestamp = [meta?.DateLastModified, meta?.updatedAt, meta?.createdAt]
                    .map(value =>
                        typeof value === "number"
                            ? value
                            : typeof value === "string"
                              ? Date.parse(value)
                              : NaN
                    )
                    .find(Number.isFinite);
                if (timestamp !== undefined) {
                    record.DateLastModified = timestamp;
                }

                return record;
            })
            .filter(Boolean);

        return { projects, consumedEntries, decodeError };
    }

    async exportBackup() {
        const storage = this.Planet.ProjectStorage;
        if (!storage || typeof storage.exportBackup !== "function") {
            return false;
        }
        try {
            const backup = await storage.exportBackup();
            if (!backup.projects || backup.projects.length === 0) {
                this._notify(_("No local projects to export."));
                return false;
            }
            const zipHelper = this._getZipHelper();
            const usedNames = new Set(["manifest.json"]);
            const zipEntries = [];
            const manifestProjects = [];
            for (const project of backup.projects) {
                const filename = this._sanitizeBackupFilename(project.ProjectName, usedNames);
                const hasStringData = typeof project.ProjectData === "string";
                zipEntries.push({
                    name: filename,
                    data: hasStringData ? project.ProjectData : "",
                    modified: project.DateLastModified
                });
                const manifestItem = {
                    file: filename,
                    ProjectName: project.ProjectName,
                    ProjectImage: project.ProjectImage,
                    DateLastModified: project.DateLastModified
                };
                if (!hasStringData) {
                    manifestItem.ProjectData = project.ProjectData;
                }
                manifestProjects.push(manifestItem);
            }
            const manifest = {
                format: backup.format,
                version: backup.version,
                exportedAt: backup.exportedAt,
                projects: manifestProjects
            };
            zipEntries.unshift({
                name: "manifest.json",
                data: JSON.stringify(manifest, null, 2)
            });

            const zipBytes = zipHelper.createZip(zipEntries);
            const dateStamp = new Date().toISOString().slice(0, 10);
            const blob = new Blob([zipBytes], {
                type: "application/zip"
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `musicblocks-projects-backup-${dateStamp}.zip`;
            link.style.display = "none";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            this._notify(
                _("Exported {n} project(s).").replace("{n}", String(backup.projects.length))
            );
            return true;
        } catch (e) {
            console.error("[LocalPlanet] Failed to export backup:", e);
            this._notify(_("Failed to export backup."), true);
            return false;
        }
    }

    async importBackupFile(file) {
        const storage = this.Planet.ProjectStorage;
        if (!file || !storage || typeof storage.importBackup !== "function") {
            return null;
        }
        let parsed;
        try {
            parsed = await this._parseBackupFile(file);
        } catch (e) {
            console.error("[LocalPlanet] Failed to read/parse backup:", e);
            this._notify(
                _(
                    "Failed to import backup file. Please select a Music Blocks backup (.zip or .json) file."
                ),
                true
            );
            return null;
        }

        try {
            const result = await storage.importBackup(parsed);
            if (storage.data && storage.data.Projects) {
                this.ProjectTable = storage.data.Projects;
            }
            this.updateProjects();
            if (result.imported > 0) {
                const msg =
                    result.skipped > 0
                        ? _("Imported {n} project(s) ({s} skipped).")
                              .replace("{n}", String(result.imported))
                              .replace("{s}", String(result.skipped))
                        : _("Imported {n} project(s).").replace("{n}", String(result.imported));
                this._notify(msg);
            } else {
                this._notify(_("No valid projects found in backup."), true);
            }
            return result;
        } catch (e) {
            console.error("[LocalPlanet] Failed to import backup:", e);
            const message =
                e && e.message === "Invalid Music Blocks backup file"
                    ? _(
                          "Failed to import backup file. Please select a Music Blocks backup (.zip or .json) file."
                      )
                    : _("Failed to save imported projects. Storage may be full.");
            this._notify(message, true);
            return null;
        }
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

        const exportBtn = document.getElementById("local-export-backup");
        if (exportBtn) {
            exportBtn.addEventListener("click", () => {
                this.exportBackup();
            });
        }

        const importBtn = document.getElementById("local-import-backup");
        const importInput = document.getElementById("local-import-backup-input");
        if (importBtn && importInput) {
            importBtn.addEventListener("click", () => {
                importInput.click();
            });
            importInput.addEventListener("change", async evt => {
                const file = evt.target.files && evt.target.files[0];
                if (file) {
                    await this.importBackupFile(file);
                }
                importInput.value = "";
            });
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { LocalPlanet };
}
