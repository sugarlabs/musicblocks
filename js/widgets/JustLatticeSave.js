// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global _ */

/* exported JustLatticeSave */

/**
 * @file JustLatticeSave.js
 * @description Exports recorded Just Intonation lattice steps (or active latched harmony)
 * into an executable Music Blocks block stack using `hertz` blocks driven by exact rational
 * `baseFreq * (num / den)` expressions.
 */
class JustLatticeSave {
    /**
     * Adjusts a reduced ratio (num/den) by an octave shift, returning positive integer terms.
     * @param {number} num
     * @param {number} den
     * @param {number} octaveShift
     * @returns {{ num: number, den: number }}
     */
    static applyOctaveToRatio(num, den, octaveShift = 0) {
        let n = Math.max(1, Math.round(Number(num) || 1));
        let d = Math.max(1, Math.round(Number(den) || 1));
        const shift = Math.trunc(Number(octaveShift) || 0);

        if (shift > 0) {
            n *= Math.pow(2, shift);
        } else if (shift < 0) {
            d *= Math.pow(2, -shift);
        }

        let x = n;
        let y = d;
        while (y !== 0) {
            const t = x % y;
            x = y;
            y = t;
        }
        const g = x || 1;
        return { num: n / g, den: d / g };
    }

    /**
     * Builds a Music Blocks block-list array representing the given steps on a Start stack.
     *
     * @param {Array<{ notes: Array<object>, durationDenominator?: number }>} steps
     * @param {number} baseFreq
     * @returns {Array}
     */
    static buildBlockStack(steps, baseFreq) {
        if (!Array.isArray(steps) || steps.length === 0) {
            return [];
        }

        const safeBase =
            Number.isFinite(Number(baseFreq)) && Number(baseFreq) > 0 ? Number(baseFreq) : 261.6256;

        const newStack = [];
        let idCounter = 0;
        const startX = 120;
        const startY = 120;

        const startBlockId = idCounter++;
        newStack.push([startBlockId, ["start", {}], startX, startY, [null, null]]);

        let lastFlowId = startBlockId;
        let lastFlowConnIndex = 1;

        for (const step of steps) {
            if (!step || !Array.isArray(step.notes) || step.notes.length === 0) {
                continue;
            }

            const noteBlockId = idCounter++;
            const durationId = idCounter++;
            const durNumId = idCounter++;
            const durDenId = idCounter++;

            newStack.push([
                noteBlockId,
                ["newnote", {}],
                0,
                0,
                [lastFlowId, durationId, null, null]
            ]);
            newStack.push([durationId, ["divide", {}], 0, 0, [noteBlockId, durNumId, durDenId]]);
            newStack.push([durNumId, ["number", { value: 1 }], 0, 0, [durationId]]);
            newStack.push([
                durDenId,
                ["number", { value: step.durationDenominator || 4 }],
                0,
                0,
                [durationId]
            ]);

            let prevInnerId = noteBlockId;
            let prevInnerSlot = 2;

            for (const note of step.notes) {
                const { num, den } = JustLatticeSave.applyOctaveToRatio(
                    note.num,
                    note.den,
                    note.octaveShift
                );
                const rawNoteBase = Number(note.baseFreq);
                const noteBase =
                    Number.isFinite(rawNoteBase) && rawNoteBase > 0 ? rawNoteBase : safeBase;
                const formattedBase = Number(noteBase.toFixed(4));

                const hertzBlockId = idCounter++;
                const multiplyId = idCounter++;
                const baseNumId = idCounter++;
                const divideId = idCounter++;
                const ratioNumId = idCounter++;
                const ratioDenId = idCounter++;

                newStack.push([hertzBlockId, ["hertz", {}], 0, 0, [prevInnerId, multiplyId, null]]);
                newStack.push([
                    multiplyId,
                    ["multiply", {}],
                    0,
                    0,
                    [hertzBlockId, baseNumId, divideId]
                ]);
                newStack.push([
                    baseNumId,
                    ["number", { value: formattedBase }],
                    0,
                    0,
                    [multiplyId]
                ]);
                newStack.push([
                    divideId,
                    ["divide", {}],
                    0,
                    0,
                    [multiplyId, ratioNumId, ratioDenId]
                ]);
                newStack.push([ratioNumId, ["number", { value: num }], 0, 0, [divideId]]);
                newStack.push([ratioDenId, ["number", { value: den }], 0, 0, [divideId]]);

                newStack[prevInnerId][4][prevInnerSlot] = hertzBlockId;
                prevInnerId = hertzBlockId;
                prevInnerSlot = 2;
            }

            const noteEndId = idCounter++;
            newStack[noteBlockId][4][3] = noteEndId;
            newStack.push([noteEndId, ["hidden", {}], 0, 0, [noteBlockId, null]]);
            newStack[lastFlowId][4][lastFlowConnIndex] = noteBlockId;
            lastFlowId = noteEndId;
            lastFlowConnIndex = 1;
        }

        // Only return a stack if at least one note block was appended after Start
        return newStack.length > 1 ? newStack : [];
    }

    /**
     * Loads a Just Intonation stack onto the workspace canvas.
     *
     * @param {object} widget - JustKeyboardWidget instance
     * @param {Array} steps
     * @param {number} baseFreq
     * @returns {boolean}
     */
    static exportToCanvas(widget, steps, baseFreq) {
        const blocks = widget && (widget.blocks || (widget.activity && widget.activity.blocks));
        if (!blocks || typeof blocks.loadNewBlocks !== "function") {
            if (widget && typeof widget.errorMsg === "function") {
                widget.errorMsg(_("Cannot save: blocks engine is unavailable."));
            }
            return false;
        }

        const stack = JustLatticeSave.buildBlockStack(steps, baseFreq);
        if (stack.length === 0) {
            if (widget && typeof widget.errorMsg === "function") {
                widget.errorMsg(_("Play, record, or latch notes on the lattice before saving."));
            }
            return false;
        }

        const palettes = widget && widget.activity && widget.activity.palettes;
        if (palettes && palettes.dict) {
            for (const name in palettes.dict) {
                if (typeof palettes.dict[name].hideMenu === "function") {
                    palettes.dict[name].hideMenu(true);
                }
            }
        }

        if (widget && widget.activity && typeof widget.activity.refreshCanvas === "function") {
            widget.activity.refreshCanvas();
        }

        blocks.loadNewBlocks(stack);

        if (widget && typeof widget.textMsg === "function") {
            widget.textMsg(_("New Just Intonation blocks generated."), 3000);
        }
        return true;
    }
}

if (typeof window !== "undefined") {
    window.JustLatticeSave = JustLatticeSave;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = JustLatticeSave;
}
