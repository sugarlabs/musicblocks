// Copyright (c) 2026 Sugar Labs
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
 * Music Blocks Doodles: a decoration-only layer, inspired by Google Doodles.
 *
 * It lays a small CSS-animated SVG on top of the splash animation and, on
 * big occasions, the toolbar logo. There are two kinds of doodle:
 *
 *   - Occasions (New Year, Pi Day, ...): new MUSIC BLOCKS lettering, and
 *     the cat gets dressed up too.
 *   - Seasons (summer, rainy, ...): new lettering only; the cat is unchanged.
 *
 * An occasion always wins over the season it falls in. It never edits,
 * replaces or waits for anything in the app:
 *
 *   - Nothing is added to the page unless a doodle is active today.
 *   - Layers are <img> elements with pointer-events: none, so they can't
 *     catch clicks and SVG scripts can't run.
 *   - Layers are only added after their files have loaded; any failure
 *     leaves the normal page exactly as it was.
 *   - Dates repeat every year (MM-DD), so nothing has to be updated yearly.
 *   - If the splash video or logo changes, the matching layer switches
 *     itself off instead of drawing in the wrong place.
 *
 * To add a doodle: put splash.svg and/or logo.svg in images/doodles/<id>/
 * and add one line to DOODLES below. See images/doodles/README.md.
 *
 * Preview any doodle with ?doodle=<id>. Turn doodles off with ?doodle=off,
 * or for good with localStorage.setItem("mbDoodles", "off"). Use
 * "occasions" instead of "off" to keep the big days but skip the seasons.
 */

(function (root) {
    "use strict";

    // from / to are inclusive, local time, "MM-DD". A range may wrap the year end.
    // The first match wins, so occasions come before seasons.
    const DOODLES = [
        // Occasions: lettering + cat
        { id: "new-year", from: "12-31", to: "01-02", splash: true, logo: true },
        { id: "christmas", from: "12-24", to: "12-26", splash: true, logo: true },
        { id: "pi-day", from: "03-14", to: "03-14", splash: true, logo: true },
        { id: "music-day", from: "06-21", to: "06-21", splash: true, logo: true },
        { id: "childrens-day", from: "11-20", to: "11-20", splash: true, logo: true },
        // Seasons: lettering only
        { id: "winter", from: "12-01", to: "02-29", splash: true, season: true },
        { id: "summer", from: "03-01", to: "05-31", splash: true, season: true },
        { id: "rainy", from: "06-01", to: "09-30", splash: true, season: true },
        { id: "autumn", from: "10-01", to: "11-30", splash: true, season: true }
    ];

    // What each layer was drawn against. If these change, the layer is skipped.
    const SPLASH_VIDEOS = ["loading-animation.webm", "loading-animation.mp4"];
    // The splash artwork paints over the old letters with white, so it only
    // fits the light theme (css/doodles.css also hides it if the theme
    // changes after it was added).
    const DARK_THEMES = ["dark", "highcontrast"];
    const LOGO_SRC = "images/logo.svg";

    const pad = n => (n < 10 ? "0" : "") + n;

    const toKey = date => pad(date.getMonth() + 1) + "-" + pad(date.getDate());

    const isInRange = (key, from, to) =>
        from <= to ? key >= from && key <= to : key >= from || key <= to;

    const findActive = (date, list) => {
        const key = toKey(date);
        return (list || DOODLES).find(d => isInRange(key, d.from, d.to)) || null;
    };

    const readSetting = () => {
        try {
            return root.localStorage.getItem("mbDoodles");
        } catch (e) {
            return null;
        }
    };

    const pickDoodle = (search, date, list) => {
        const doodles = list || DOODLES;
        const param = new URLSearchParams(search || "").get("doodle");
        if (param === "off") return null;
        if (param) return doodles.find(d => d.id === param) || null;
        const setting = readSetting();
        if (setting === "off") return null;
        const conn = root.navigator && root.navigator.connection;
        if (conn && conn.saveData) return null;
        return findActive(date, setting === "occasions" ? doodles.filter(d => !d.season) : doodles);
    };

    const loadImage = (src, className, alt) =>
        new Promise((resolve, reject) => {
            const img = root.document.createElement("img");
            img.className = "mb-doodle-layer " + className;
            img.alt = alt || "";
            img.setAttribute("aria-hidden", "true");
            img.decoding = "async";
            img.draggable = false;
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });

    const loadStyles = href =>
        new Promise((resolve, reject) => {
            const link = root.document.createElement("link");
            link.rel = "stylesheet";
            link.href = href;
            link.onload = () => resolve(link);
            link.onerror = reject;
            root.document.head.appendChild(link);
        });

    const addSplashLayer = (doodle, base) => {
        const doc = root.document;
        const video = doc.querySelector("#loading-media video");
        const wrapper = video && video.parentElement;
        if (!wrapper) return Promise.resolve(null);
        const source = video.querySelector("source");
        if (!source || SPLASH_VIDEOS.indexOf(source.getAttribute("src")) === -1) {
            return Promise.resolve(null);
        }
        const body = doc.body;
        if (body && DARK_THEMES.some(theme => body.classList.contains(theme))) {
            return Promise.resolve(null);
        }
        const container = doc.getElementById("loading-image-container");
        return loadImage(base + doodle.id + "/splash.svg", "mb-doodle-splash").then(img => {
            // Don't add anything if the app finished loading in the meantime.
            if (container && container.style.display === "none") return null;
            wrapper.classList.add("mb-doodle-host");
            wrapper.appendChild(img);
            return img;
        });
    };

    const addLogoLayer = (doodle, base) => {
        const doc = root.document;
        const host = doc.getElementById("mb-logo");
        const logo = host && host.querySelector("img");
        if (!logo || logo.getAttribute("src") !== LOGO_SRC) return Promise.resolve(null);
        return loadImage(base + doodle.id + "/logo.svg", "mb-doodle-logo").then(img => {
            const place = () => {
                img.style.left = logo.offsetLeft + "px";
                img.style.top = logo.offsetTop + "px";
                img.style.width = logo.offsetWidth + "px";
                img.style.height = logo.offsetHeight + "px";
            };
            host.classList.add("mb-doodle-host");
            host.appendChild(img);
            place();
            if (typeof root.ResizeObserver === "function") {
                new root.ResizeObserver(place).observe(logo);
            }
            return img;
        });
    };

    const start = options => {
        const opts = options || {};
        const doc = root.document;
        const doodle = pickDoodle(
            opts.search !== undefined ? opts.search : root.location.search,
            opts.date || new Date(),
            opts.doodles
        );
        if (!doodle) return Promise.resolve(null);

        const base = opts.base || "images/doodles/";
        const cssHref = opts.cssHref || "css/doodles.css";
        const quiet = () => null;

        return loadStyles(cssHref)
            .then(() => {
                doc.documentElement.setAttribute("data-doodle", doodle.id);
                return Promise.all([
                    doodle.splash ? addSplashLayer(doodle, base).catch(quiet) : null,
                    doodle.logo ? addLogoLayer(doodle, base).catch(quiet) : null
                ]);
            })
            .then(() => doodle)
            .catch(quiet);
    };

    const api = { DOODLES, toKey, isInRange, findActive, pickDoodle, start };

    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
    } else {
        root.MBDoodles = api;
        // Runs after splash-screen.js has built the splash (both are deferred).
        root.document.addEventListener("DOMContentLoaded", () => {
            try {
                start();
            } catch (e) {
                // Decorations must never break the app.
            }
        });
    }
})(typeof window !== "undefined" ? window : this);
