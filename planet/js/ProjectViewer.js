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

   _, jQuery, hideOnClickOutside
*/
/*
   exported

   ProjectViewer
*/

class ProjectViewer {
    constructor(Planet) {
        this.Planet = Planet;
        this.ProjectCache = Planet.GlobalPlanet.cache;
        this.PlaceholderMBImage = "images/mbgraphic.png";
        this.PlaceholderTBImage = "images/tbgraphic.png";
        this.ReportError = _("Error: Report could not be submitted. Try again later.");
        this.ReportSuccess = _(
            "Thank you for reporting this project. A moderator will review the project shortly, to verify violation of the Sugar Labs Code of Conduct."
        );
        this.ReportEnabledButton = _("Report Project");
        this.ReportDisabledButton = _("Project Reported");
        this.ReportDescriptionError = _("Report description required");
        this.ReportDescriptionTooLongError = _("Report description too long");
        this.id = null;
        this.listenerRefs = [];
    }

    open(id) {
        const Planet = this.Planet;
        if (this.id !== id) this.closeReporter();
        this.id = id;
        const proj = this.ProjectCache[id];

        const setBoldText = (el, text) => {
            el.textContent = "";
            const b = document.createElement("b");
            b.textContent = String(text);
            el.appendChild(b);
        };

        const options = {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "numeric"
        };
        const last_updated_timestamp = proj.ProjectLastUpdated;
        const formatted_LastUpdated = new Date(last_updated_timestamp).toLocaleString(
            undefined,
            options
        );
        const created_timestamp = proj.ProjectCreatedDate;
        const formatted_CreatedDate = new Date(created_timestamp).toLocaleString(
            undefined,
            options
        );

        document.getElementById("projectviewer-title").textContent = proj.ProjectName;
        setBoldText(document.getElementById("projectviewer-last-updated"), formatted_LastUpdated);
        setBoldText(document.getElementById("projectviewer-date"), formatted_CreatedDate);
        setBoldText(document.getElementById("projectviewer-downloads"), proj.ProjectDownloads);
        setBoldText(document.getElementById("projectviewer-likes"), proj.ProjectLikes);

        // ── Thumbnail ────────────────────────────────────────────────────
        // Use the REST thumbnail endpoint when available, fall back to
        // the in-memory data URL or a placeholder.
        let img;
        if (proj.hasThumbnail === 1 && Planet.ServerInterface.getThumbnailUrl) {
            img = Planet.ServerInterface.getThumbnailUrl(this.id);
        } else if (proj.ProjectImage && proj.ProjectImage !== "") {
            img = proj.ProjectImage;
        } else {
            img =
                proj.ProjectIsMusicBlocks === 1 ? this.PlaceholderMBImage : this.PlaceholderTBImage;
        }

        document.getElementById("projectviewer-image").src = img;
        document.getElementById("projectviewer-image").alt = _("Project thumbnail");
        document.getElementById("projectviewer-description").textContent = proj.ProjectDescription;

        // ── Tags ─────────────────────────────────────────────────────────
        // ProjectTags is an array of lowercase topic strings (e.g. ["music","math"]).
        // Planet.TagsManifest keys are the same lowercase strings.
        const tagcontainer = document.getElementById("projectviewer-tags");
        tagcontainer.replaceChildren();
        for (let i = 0; i < proj.ProjectTags.length; i++) {
            const chip = document.createElement("div");
            chip.classList.add("chipselect");
            const entry = Planet.TagsManifest && Planet.TagsManifest[proj.ProjectTags[i]];
            chip.textContent = entry
                ? _(entry.TagName)
                : _(proj.ProjectTags[i].charAt(0).toUpperCase() + proj.ProjectTags[i].slice(1));
            tagcontainer.appendChild(chip);
        }

        if (Planet.ProjectStorage.isReported(this.id)) {
            document.getElementById("projectviewer-report-project").style.display = "none";
            document.getElementById("projectviewer-report-project-disabled").style.display =
                "block";
        } else {
            document.getElementById("projectviewer-report-project").style.display = "block";
            document.getElementById("projectviewer-report-project-disabled").style.display = "none";
        }

        jQuery("#projectviewer").modal("open");
    }

    download() {
        const Planet = this.Planet;
        const proj = this.ProjectCache[this.id];

        // If the backend exposes a ZIP download endpoint, use it directly.
        // This avoids fetching the full JSON into memory just to re-save it.
        if (Planet.ServerInterface.downloadProjectZip) {
            Planet.ServerInterface.downloadProjectZip(this.id);
            return;
        }

        // Fallback: fetch project data and use SaveInterface
        this.Planet.GlobalPlanet.getData(this.id, this.afterDownload.bind(this));
    }

    afterDownload(data) {
        const Planet = this.Planet;

        const proj = this.ProjectCache[this.id];
        let image = Planet.ProjectStorage.ImageDataURL;
        if (proj.ProjectImage !== "" && proj.ProjectImage !== null) image = proj.ProjectImage;

        Planet.SaveInterface.saveHTML(
            proj.ProjectName,
            data,
            image,
            proj.ProjectDescription,
            this.id
        );
    }

    openProject() {
        // newPageTitle = proj.ProjectName;
        // document.title = newPageTitle;
        this.Planet.GlobalPlanet.openGlobalProject(this.id);
    }

    mergeProject() {
        // newPageTitle = proj.ProjectName;
        // document.title = newPageTitle;
        this.Planet.GlobalPlanet.mergeGlobalProject(this.id);
    }

    openReporter() {
        document.getElementById("reportdescription").value = "";
        document.getElementById("projectviewer-report-content").style.display = "block";
        document.getElementById("projectviewer-reportsubmit-content").style.display = "none";
        document.getElementById("projectviewer-report-progress").style.visibility = "hidden";
        document.getElementById("report-error").style.display = "none";
        document.getElementById("projectviewer-report-card").style.display = "block";

        hideOnClickOutside(
            [
                document.getElementById("projectviewer-report-card"),
                document.getElementById("projectviewer-report-project")
            ],
            "projectviewer-report-card"
        );
    }

    submitReporter() {
        const text = document.getElementById("reportdescription").value;

        if (text.trim() === "") {
            document.getElementById("report-error").textContent = this.ReportDescriptionError;
            document.getElementById("report-error").style.display = "block";
            return;
        } else if (text.length > 1000) {
            document.getElementById("report-error").textContent =
                this.ReportDescriptionTooLongError;
            document.getElementById("report-error").style.display = "block";
            return;
        } else {
            document.getElementById("projectviewer-report-progress").style.visibility = "visible";
            const reportedId = this.id;
            this.Planet.ServerInterface.reportProject(reportedId, text, data =>
                this.afterReport(data, reportedId)
            );
        }
    }

    afterReport(data, reportedId = this.id) {
        if (data.success) this.Planet.ProjectStorage.report(reportedId, true);
        if (this.id !== reportedId) return;

        if (data.success) {
            document.getElementById("submittext").textContent = this.ReportSuccess;
            document.getElementById("projectviewer-report-project").style.display = "none";
            document.getElementById("projectviewer-report-project-disabled").style.display =
                "block";
        } else document.getElementById("submittext").textContent = this.ReportError;

        document.getElementById("projectviewer-report-content").style.display = "none";
        document.getElementById("projectviewer-report-progress").style.visibility = "hidden";
        document.getElementById("projectviewer-reportsubmit-content").style.display = "block";
    }

    closeReporter() {
        document.getElementById("projectviewer-report-card").style.display = "none";
        document.getElementById("projectviewer-report-progress").style.visibility = "hidden";
    }

    init() {
        const register = (elemId, type, handler) => {
            const el = document.getElementById(elemId);
            if (!el) return;
            const bound = handler.bind(this);
            el.addEventListener(type, bound);
            this.listenerRefs.push({ el, type, bound });
        };

        register("projectviewer-download-file", "click", this.download);
        register("projectviewer-open-mb", "click", this.openProject);
        register("projectviewer-merge-mb", "click", this.mergeProject);
        register("projectviewer-report-project", "click", this.openReporter);
        register("projectviewer-report-submit", "click", this.submitReporter);
        register("projectviewer-report-close", "click", this.closeReporter);
    }

    destroy() {
        if (!this.listenerRefs) return;
        this.listenerRefs.forEach(({ el, type, bound }) => {
            el.removeEventListener(type, bound);
        });
        this.listenerRefs = [];
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ProjectViewer;
}
