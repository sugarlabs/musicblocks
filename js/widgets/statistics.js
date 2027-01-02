// Copyright (c) 2016-21 Walter Bender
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

   docById, analyzeProject, runAnalytics, scoreToChartData,
   getChartOptions, _, announceToScreenReader
 */

/* exported StatsWindow */

/** This widget displays the status of selected parameters and notes as they are being played. */
class StatsWindow {
    /**
     * @constructor
     */
    constructor(activity) {
        this.activity = activity;
        this.isOpen = true;
        this._inFlight = false;
        this._chart = null;

        this.widgetWindow = window.widgetWindows.windowFor(this, "stats", "stats");
        this.widgetWindow.clear();
        this.widgetWindow.show();
        announceToScreenReader(_("Statistics opened"));
        this.widgetWindow.addButton("reload.svg", 32, _("Refresh")).onclick = () => {
            this.refresh();
        };
        this.widgetWindow.onclose = () => {
            this.isOpen = false;
            if (this._chart) {
                this.activity.loading = false;
                document.body.style.cursor = "default";
            }
            this._destroyChart();
            this._inFlight = false;
            this.activity.blocks.showBlocks();
            announceToScreenReader(_("Statistics closed"));
            this.widgetWindow.destroy();
            this.activity.logo.statsWindow = null;
        };

        // Lazy-load Chart.js on demand instead of eagerly at startup.
        // This saves ~3-5 MB of heap memory when the statistics widget
        // is never opened (the common case).
        // If Chart is already loaded (e.g. previously used), call synchronously.
        if (typeof window.Chart !== "undefined") {
            this.doAnalytics();
        } else {
            this._ensureChartLoaded()
                .then(() => {
                    this.doAnalytics();
                })
                .catch(err => {
                    console.error("Failed to load Chart.js:", err);
                });
        }

        this.widgetWindow.onmaximize = () => {
            const body = this.widgetWindow.getWidgetBody();
            body.textContent = "";

            if (this.widgetWindow.isMaximized()) {
                body.style.display = "flex";
                body.style.justifyContent = "space-between";
                body.style.alignItems = "flex-start";
                body.style.flexWrap = "wrap";
                body.style.gap = "16px";
                body.style.padding = "0px 2vw";
                body.style.overflow = "auto";
            } else {
                body.style.display = "";
                body.style.justifyContent = "";
                body.style.alignItems = "";
                body.style.flexWrap = "";
                body.style.gap = "";
                body.style.overflow = "";
                body.style.padding = "0px";
            }

            this.doAnalytics();
        };
        this.widgetWindow.sendToCenter();
    }

    /**
     * Re-runs analytics and updates the chart display.
     * @public
     * @returns {void}
     */
    refresh() {
        if (!this.isOpen || this._inFlight) {
            return;
        }
        this._inFlight = true;
        this.widgetWindow.getWidgetBody().replaceChildren();
        if (typeof window.Chart !== "undefined") {
            this.doAnalytics();
        } else {
            this._ensureChartLoaded()
                .then(() => {
                    this.doAnalytics();
                })
                .catch(err => {
                    this._inFlight = false;
                    console.error("Failed to load Chart.js:", err);
                });
        }
    }

    /** Release the temporary chart and cancel its pending animation. */
    _destroyChart() {
        const chart = this._chart;
        this._chart = null;
        if (chart) {
            chart.stop();
            chart.destroy();
        }
    }

    /**
     * Lazily loads Chart.js via RequireJS if not already available.
     * @returns {Promise<void>}
     */
    _ensureChartLoaded() {
        if (typeof window.Chart !== "undefined") {
            return Promise.resolve();
        }
        return new Promise((resolve, reject) => {
            require(["Chart"], () => {
                if (typeof window.Chart !== "undefined") {
                    resolve();
                } else {
                    reject(new Error("Chart global not found after loading"));
                }
            }, reject);
        });
    }

    /**
     * Renders and carries out analysis of the MB project.
     * @public
     * @returns {void}
     */
    doAnalytics() {
        const __releaseBusyState = () => {
            this.activity.loading = false;
            document.body.style.cursor = "default";
            this._inFlight = false;
        };

        if (!this.isOpen) {
            this._inFlight = false;
            return;
        }
        this._destroyChart();
        this.activity.blocks.activeBlock = null;
        const myChart = docById("myChart");
        const ctx = myChart ? myChart.getContext("2d") : null;
        if (!myChart || !ctx) {
            console.error("Statistics canvas or 2D context is unavailable");
            __releaseBusyState();
            return;
        }

        this.activity.loading = true;
        document.body.style.cursor = "wait";

        let myRadarChart = null;

        const __callback = () => {
            if (!this.isOpen || this._chart !== myRadarChart) {
                return;
            }

            try {
                const imageData = myRadarChart.toBase64Image();
                const img = new Image();
                img.src = imageData;

                if (this.widgetWindow.isMaximized()) {
                    img.width =
                        this.widgetWindow.getWidgetFrame().getBoundingClientRect().height - 80;
                } else {
                    img.width = 200;
                }

                img.style.maxWidth = "100%";
                img.style.height = "auto";
                img.style.minWidth = "0";
                img.style.objectFit = "contain";

                this.widgetWindow.getWidgetBody().appendChild(img);
                this.activity.blocks.hideBlocks();
                this.activity.showBlocksAfterRun = false;
            } finally {
                this._destroyChart();
                __releaseBusyState();
            }
        };

        // Only the analysis and chart construction are guarded: those are the
        // steps that consume project data and can throw on a malformed or
        // oversized project, and they are the only ones that run while the busy
        // state is set.
        try {
            const scores = analyzeProject(this.activity);
            runAnalytics(this.activity);
            const data = scoreToChartData(scores);
            const options = getChartOptions(__callback);
            this._chart = myRadarChart = new window.Chart(ctx).Radar(data, options);
        } catch (err) {
            console.error("Statistics analysis failed:", err);
            __releaseBusyState();
            return;
        }

        this.jsonObject = document.createElement("ul");
        this.jsonObject.style.float = "left";
        this.widgetWindow.getWidgetBody().appendChild(this.jsonObject);
    }

    /**
     * @public
     * @param {Array} stats
     * @returns {void}
     */
    displayInfo(stats) {
        if (!this.isOpen || !this.jsonObject || !stats) {
            return;
        }
        const lowestNote = stats["lowestNote"];
        const highestNote = stats["highestNote"];
        const lowestNoteLabel =
            lowestNote && Number.isFinite(lowestNote[2])
                ? `${lowestNote[0]},${lowestNote[2].toFixed(0)}Hz`
                : _("N/A");
        const highestNoteLabel =
            highestNote && Number.isFinite(highestNote[2])
                ? `${highestNote[0]},${highestNote[2].toFixed(0)}Hz`
                : _("N/A");
        const items = [
            [_("duples"), stats["duples"]],
            [_("triplets"), stats["triplets"]],
            [_("quintuplets"), stats["quintuplets"]],
            [
                _("pitch names"),
                stats["pitchNames"] ? Array.from(stats["pitchNames"]).join(", ") : ""
            ],
            [_("number of notes"), stats["numberOfNotes"]],
            [_("lowest note"), lowestNoteLabel],
            [_("highest note"), highestNoteLabel],
            [_("rests used"), stats["rests"]],
            [_("ornaments used"), stats["ornaments"]]
        ];

        if (stats["totalSeconds"] !== undefined) {
            const formatSecs =
                typeof formatSeconds === "function"
                    ? formatSeconds
                    : typeof UtilsLogic !== "undefined" && UtilsLogic.formatSeconds
                      ? UtilsLogic.formatSeconds
                      : sec => sec;
            items.push([_("total duration"), formatSecs(stats["totalSeconds"])]);
        }

        this.jsonObject.replaceChildren(
            ...items.map(([label, value], index) => {
                const li = document.createElement("li");
                li.textContent = `${label}: ${value}`;
                if (index === 3 || index === 5 || index === 6) {
                    li.style.whiteSpace = "pre-wrap";
                    li.style.width = "150px";
                }
                return li;
            })
        );
    }
}
/* istanbul ignore next */
if (typeof module !== "undefined") {
    module.exports = StatsWindow;
}
