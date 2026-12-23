// Copyright (c) 2014-22 Walter Bender
// Copyright (c) Yash Khandelwal, GSoC'15
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global DOMParser, XMLSerializer, _, EXPANDBUTTON, COLLAPSEBUTTON, TURTLESVG, FILLCOLORS, STROKECOLORS */

const extractSVGInner = (svgString, label) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, "image/svg+xml");
    const svgEl = doc.querySelector("svg");
    if (!svgEl) return "";

    // Remove drop shadow filters safely
    svgEl.querySelectorAll("[filter]").forEach(el => {
        el.removeAttribute("filter");
    });

    if (typeof label === "string") {
        const span = svgEl.querySelector("text tspan");
        if (span) {
            // SVG collapses newlines inside a tspan. Keep the label's original
            // anchor and advance one font size per line, as SVG.text() does.
            const [first, ...rest] = label.split(/\r\n?|\n/);
            const text = span.parentNode;
            span.textContent = first;
            text.replaceChildren(span);
            for (const line of rest) {
                const next = span.cloneNode(false);
                next.removeAttribute("y");
                next.setAttribute("dy", "1em");
                next.textContent = line;
                text.appendChild(next);
            }
        }
    }

    return svgEl.innerHTML;
};

/**
 * @param {object} activity - The Activity instance.
 * @returns {string} encoded SVG string of all visible blocks
 */
const printBlockSVG = activity => {
    let startCounter = 0;
    const svgParts = [];
    let minX = Infinity;
    let minY = Infinity;
    let xMax = -Infinity;
    let yMax = -Infinity;
    let parts;
    for (let i = 0; i < activity.blocks.blockList.length; i++) {
        if (!activity.blocks.blockList[i] || activity.blocks.blockList[i].ignore()) {
            continue;
        }
        const block = activity.blocks.blockList[i];
        if (block.container.x < minX) minX = block.container.x;
        if (block.container.y < minY) minY = block.container.y;
        if (block.container.x + block.width > xMax) xMax = block.container.x + block.width;
        if (block.container.y + block.height > yMax) yMax = block.container.y + block.height;
    }
    if (minX === Infinity) {
        minX = 0;
        minY = 0;
        xMax = 0;
        yMax = 0;
    }
    const offsetX = minX < 0 ? -minX : 0;
    const offsetY = minY < 0 ? -minY : 0;
    for (let i = 0; i < activity.blocks.blockList.length; i++) {
        if (!activity.blocks.blockList[i] || activity.blocks.blockList[i].ignore()) {
            continue;
        }

        const rawSVG = activity.blocks.blockList[i].collapsed
            ? activity.blocks.blockCollapseArt[i]
            : activity.blocks.blockArt[i];

        if (!rawSVG) {
            continue;
        }

        if (activity.blocks.blockList[i].isCollapsible()) {
            svgParts.push("<g>");
        }

        svgParts.push(
            '<g transform="translate(' +
                (activity.blocks.blockList[i].container.x + offsetX) +
                ", " +
                (activity.blocks.blockList[i].container.y + offsetY) +
                ')">'
        );

        const block = activity.blocks.blockList[i];
        if (!block.hasValueDrivenLabel()) {
            const label =
                block.collapsed && block.isInlineCollapsible()
                    ? block.collapseText?.text
                    : undefined;
            svgParts.push(extractSVGInner(rawSVG, label));
        } else {
            // Safer SVG manipulation using DOM instead of string splitting
            const parser = new DOMParser();
            const doc = parser.parseFromString(rawSVG, "image/svg+xml");

            // remove dropshadow filter if present
            const filtered = doc.querySelector('[style*="filter:url(#dropshadow)"]');
            if (filtered) {
                filtered.style.filter = "";
            }

            // Find correct tspan to inject value (matches previous behaviour)
            let target = null;

            // 1) Prefer empty tspan (most block SVGs reserve this for value)
            target = Array.from(doc.querySelectorAll("text tspan")).find(
                t => !t.textContent || t.textContent.trim() === ""
            );

            // 2) Otherwise fallback to last tspan
            if (!target) {
                const tspans = doc.querySelectorAll("text tspan");
                if (tspans.length) target = tspans[tspans.length - 1];
            }

            // 3) Final fallback to text node
            if (!target) {
                target = doc.querySelector("text");
            }

            if (target) {
                // Use the label shown on the canvas, which is shortened
                // with "..." to fit the block, so a long value doesn't run
                // past the edge of the block in the artwork.
                if (block.text && typeof block.text.text === "string" && block.text.text !== "") {
                    target.textContent = block.text.text;
                } else {
                    const val = block.value;
                    target.textContent = typeof val === "string" ? _(val) : val;
                }
            }

            // serialize without outer <svg> wrapper (matches previous behavior)
            let serialized = new XMLSerializer().serializeToString(doc.documentElement);

            // remove outer svg tags because original code skipped them
            serialized = serialized.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");

            svgParts.push(serialized);
        }

        svgParts.push("</g>");

        if (activity.blocks.blockList[i].isCollapsible()) {
            let y;
            if (activity.blocks.blockList[i].isInlineCollapsible()) {
                y = activity.blocks.blockList[i].container.y + 4;
            } else {
                y = activity.blocks.blockList[i].container.y + 12;
            }

            svgParts.push(
                '<g transform="translate(' +
                    (activity.blocks.blockList[i].container.x + offsetX) +
                    ", " +
                    (y + offsetY) +
                    ') scale(0.5 0.5)">'
            );
            if (activity.blocks.blockList[i].collapsed) {
                parts = EXPANDBUTTON.split("><");
            } else {
                parts = COLLAPSEBUTTON.split("><");
            }

            for (let p = 2; p < parts.length - 1; p++) {
                svgParts.push("<" + parts[p] + ">");
            }

            svgParts.push("</g>");
        }

        if (activity.blocks.blockList[i].name === "start") {
            const x = activity.blocks.blockList[i].container.x + 110 + offsetX;
            const y = activity.blocks.blockList[i].container.y + 12 + offsetY;
            svgParts.push('<g transform="translate(' + x + ", " + y + ') scale(0.4 0.4)">');

            parts = TURTLESVG.replace(/fill_color/g, FILLCOLORS[startCounter])
                .replace(/stroke_color/g, STROKECOLORS[startCounter])
                .split("><");

            startCounter += 1;
            if (startCounter > 9) {
                startCounter = 0;
            }

            for (let p = 2; p < parts.length - 1; p++) {
                svgParts.push("<" + parts[p] + ">");
            }

            svgParts.push("</g>");
        }

        if (activity.blocks.blockList[i].isCollapsible()) {
            svgParts.push("</g>");
        }
    }

    svgParts.push("</svg>");

    const width = xMax + offsetX;
    const height = yMax + offsetY;
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        width +
        '" height="' +
        height +
        '">' +
        encodeURIComponent(svgParts.join(""))
    );
};

/**
 * @param {object} activity - The Activity instance.
 * @returns {Promise<string>} PNG data URL of the block artwork
 */
const printBlockPNG = async activity => {
    const svgContent = printBlockSVG(activity);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const parser = new DOMParser();
    const svgDoc = parser.parseFromString(decodeURIComponent(svgContent), "image/svg+xml");
    const svgElement = svgDoc.documentElement;
    const width = parseInt(svgElement.getAttribute("width"), 10);
    const height = parseInt(svgElement.getAttribute("height"), 10);
    canvas.width = width;
    canvas.height = height;
    const img = new Image();
    const svgBlob = new Blob([decodeURIComponent(svgContent)], {
        type: "image/svg+xml;charset=utf-8"
    });
    const url = URL.createObjectURL(svgBlob);
    return new Promise((resolve, reject) => {
        img.onload = () => {
            ctx.drawImage(img, 0, 0);
            URL.revokeObjectURL(url);
            const pngDataUrl = canvas.toDataURL("image/png");
            resolve(pngDataUrl);
        };
        img.onerror = err => {
            URL.revokeObjectURL(url);
            reject(err);
        };
        img.src = url;
    });
};

if (typeof define === "function" && define.amd) {
    define(function () {
        return { extractSVGInner, printBlockSVG, printBlockPNG };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { extractSVGInner, printBlockSVG, printBlockPNG };
}
