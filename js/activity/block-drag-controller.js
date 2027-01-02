// Copyright (c) 2026 Sugarlabs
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
   These are intentionally bare globals, not RequireJS dependency-injected
   parameters. This file follows the same convention as blocks.js and
   block.js: the app is not built as real ES modules, so RequireJS's shim
   `deps` (see loader.js) only sequences <script> load order, and the
   values below are attached to `window` by the modules that own them
   before this file's code ever runs. Converting this one file to receive
   them as AMD parameters would make it inconsistent with every other
   script in js/ without removing the underlying global dependency (the
   values still come from window at runtime either way).
   - js/utils/utils.js: delayExecution, getTextWidth, _
   - js/artwork.js: DEFAULTBLOCKSCALE
   - js/block.js: STRINGLEN, TEXTWIDTH
   - js/block-constants.js: MINIMUMDOCKDISTANCE, LONGSTACK

   Block collapsibility is determined via the capability-metadata system:
   call block.isCollapsible() / block.isInlineCollapsible() on the Block
   instance directly. No global classification lists are consulted here.
*/
/* global DEFAULTBLOCKSCALE, STRINGLEN, TEXTWIDTH, delayExecution, getTextWidth, _,
   MINIMUMDOCKDISTANCE, LONGSTACK, announceToScreenReader, widgetWindows */

/* exported setupBlockDragController, BlockDragController */

/**
 * Manages block dragging: computing the group of connected blocks that
 * move together, applying pointer-driven position deltas, and resolving
 * dock snapping when a drag ends.
 */
class BlockDragController {
    /**
     * @param {object} blocks - The Blocks instance.
     */
    constructor(blocks) {
        this.blocks = blocks;
    }

    /**
     * Adjust the dock positions of all blocks in the current drag group.
     * @private
     * @returns {void}
     */
    _adjustBlockPositions() {
        const blocks = this.blocks;
        if (blocks.dragGroup.length < 2) {
            return;
        }

        blocks.adjustDocks(blocks.dragGroup[0], true);
    }

    /**
     * Create the drag group from the blocks connected to blk.
     * @param - blk - block
     * @public
     * @returns {void}
     */
    findDragGroup(blk) {
        const blocks = this.blocks;
        if (blk === null) {
            console.debug("null block passed to findDragGroup");
            return;
        }

        blocks.dragLoopCounter = 0;
        blocks.dragGroup = [];
        this._calculateDragGroup(blk);
    }

    /**
     * Cache the drag group for a block. Call on mousedown so the
     * expensive tree traversal runs once, not on every pressmove.
     * @param - blk - block index
     * @public
     * @returns {void}
     */
    cacheDragGroup(blk) {
        const blocks = this.blocks;
        this.findDragGroup(blk);
        blocks._cachedDragGroup = blocks.dragGroup.slice();
    }

    /**
     * Invalidate the cached drag group (call on pressup/mouseout).
     * @public
     * @returns {void}
     */
    clearCachedDragGroup() {
        const blocks = this.blocks;
        blocks._cachedDragGroup = null;
        blocks._dragActiveGroup = null;
        // moveBlockRelative/moveBlockRelativeBatched raise isBlockMoving on
        // every pressmove, but blockMoved() is the only place that lowers it
        // and it runs only for a drag that passed the movement threshold and
        // ended away from the trashcan. Clearing here instead covers every
        // way a drag can finish, since both the mouseout and pressup handlers
        // call this unconditionally once the drag is over.
        blocks.isBlockMoving = false;
    }

    /**
     * Reconcile spatial-grid positions after a drag that deferred updates.
     * @public
     * @returns {void}
     */
    syncDragGroupSpatialGrid() {
        const blocks = this.blocks;
        const dragGroup = blocks._cachedDragGroup ?? blocks.dragGroup;

        for (const blk of dragGroup) {
            blocks._updateSpatialGrid(blk);
        }
    }

    /**
     * Given a block, find all the blocks connected to it.
     * @param - blk - block
     * @private
     * @returns {void}
     */
    _calculateDragGroup(blk) {
        const blocks = this.blocks;
        blocks.dragLoopCounter += 1;
        if (blocks.dragLoopCounter > blocks.blockList.length) {
            console.debug(
                "Maximum loop counter exceeded in calculateDragGroup... this is bad. " + blk
            );
            return;
        }

        if (blk === null) {
            console.debug("null block passed to calculateDragGroup");
            return;
        }

        const myBlock = blocks.blockList[blk];
        /** If this happens, something is really broken. */
        if (myBlock === null || myBlock === undefined) {
            console.debug("null block encountered... this is bad. " + blk);
            return;
        }

        /** As before, does these ever happen? */
        if (myBlock.connections === null) {
            blocks.dragGroup = [blk];
            return;
        }

        /** Some malformed blocks might have no connections. */
        if (myBlock.connections.length === 0) {
            blocks.dragGroup = [blk];
            return;
        }

        blocks.dragGroup.push(blk);

        for (let c = 1; c < myBlock.connections.length; c++) {
            const cblk = myBlock.connections[c];
            if (cblk !== null) {
                /** Recurse */
                this._calculateDragGroup(cblk);
            }
        }
    }

    /**
     * Relative move of a block (and its label) by dx, dy
     * @param - blk - block
     * @param - dx - updated x position
     * @param - dy - updated y position
     * @public
     * @returns {void}
     */
    moveBlockRelative(blk, dx, dy) {
        const blocks = this.blocks;
        blocks.inLongPress = false;
        blocks.isBlockMoving = true;
        const myBlock = blocks.blockList[blk];
        if (myBlock.container !== null) {
            myBlock.container.x += dx;
            myBlock.container.y += dy;

            blocks._updateSpatialGrid(blk);

            if (blocks._deferCheckBoundsCount > 0) {
                blocks._checkBoundsPending = true;
            } else {
                blocks.scheduleCheckBounds();
            }
        } else {
            console.debug("No container yet for block " + myBlock.name);
        }
    }

    /**
     * Move a block by dx, dy without running checkBounds.
     * Used during drag operations where checkBounds is deferred
     * to a single rAF-scheduled call at the end of the frame.
     * @param - blk - block index
     * @param - dx - delta x
     * @param - dy - delta y
     * @param {boolean} deferSpatialGrid - defer spatial-grid updates until drag release
     * @public
     * @returns {void}
     */
    moveBlockRelativeBatched(blk, dx, dy, deferSpatialGrid = false) {
        const blocks = this.blocks;
        blocks.inLongPress = false;
        blocks.isBlockMoving = true;
        const myBlock = blocks.blockList[blk];
        if (myBlock.container) {
            myBlock.container.x += dx;
            myBlock.container.y += dy;
            if (!deferSpatialGrid) {
                blocks._updateSpatialGrid(blk);
            }
        }
    }

    /**
     * Moves the blocks in a stack to a new position.
     * @param blk - block
     * @param dx - x position
     * @param dy - y position
     * @public
     * @returns {void}
     */
    moveStackRelative(blk, dx, dy) {
        const blocks = this.blocks;
        this.findDragGroup(blk);
        if (blocks.dragGroup.length > 0) {
            blocks._beginDeferCheckBounds();
            for (let b = 0; b < blocks.dragGroup.length; b++) {
                this.moveBlockRelative(blocks.dragGroup[b], dx, dy);
            }
            blocks._endDeferCheckBounds();
        }
    }

    /**
     * Returns whether a candidate target block can receive a docked block.
     * @param {object} targetBlock - Candidate target Block instance.
     * @private
     * @returns {boolean}
     */
    _isUsableTargetBlock(targetBlock) {
        if (
            !targetBlock ||
            targetBlock.trash ||
            targetBlock.inCollapsed ||
            !targetBlock.container
        ) {
            return false;
        }

        if (typeof targetBlock.isCollapsible === "function" && targetBlock.isCollapsible()) {
            if (
                typeof targetBlock.isInlineCollapsible === "function" &&
                !targetBlock.isInlineCollapsible()
            ) {
                if (targetBlock.collapsed) {
                    return false;
                }
            }
        }

        return Boolean(targetBlock.connections && targetBlock.docks);
    }

    /**
     * Returns the first connection slot index inspected on a candidate target block.
     * @param {object} targetBlock - Candidate target Block instance.
     * @private
     * @returns {number}
     */
    _getDockStartIndex(targetBlock) {
        if (
            typeof targetBlock.isInlineCollapsible === "function" &&
            targetBlock.isInlineCollapsible() &&
            targetBlock.collapsed
        ) {
            return targetBlock.connections.length - 1;
        }
        return 1;
    }

    /**
     * Returns whether slot `i` on `targetBlock` can accept a dock of type `blkType`.
     * @param {object} targetBlock - Candidate target Block instance.
     * @param {number} i - Connection/dock index on `targetBlock`.
     * @param {string} blkType - Dock type of the moving block's top dock (`docks[0][2]`).
     * @private
     * @returns {boolean}
     */
    _isUsableTargetDock(targetBlock, i, blkType) {
        const blocks = this.blocks;
        if (
            i === targetBlock.connections.length - 1 &&
            targetBlock.connections[i] !== null &&
            blocks.blockList[targetBlock.connections[i]] &&
            blocks.blockList[targetBlock.connections[i]].isNoHitBlock()
        ) {
            return false;
        }
        if (
            ["backward", "status"].includes(targetBlock.name) &&
            i === 1 &&
            targetBlock.connections[1] !== null &&
            blocks.blockList[targetBlock.connections[1]] &&
            blocks.blockList[targetBlock.connections[1]].isNoHitBlock()
        ) {
            return false;
        }
        if (
            targetBlock.name === "action" &&
            i === 2 &&
            targetBlock.connections[2] !== null &&
            blocks.blockList[targetBlock.connections[2]] &&
            blocks.blockList[targetBlock.connections[2]].isNoHitBlock()
        ) {
            return false;
        }

        return blocks._testConnectionType(blkType, targetBlock.docks[i][2]);
    }

    /**
     * Find candidate block and connection to snap to while dragging thisBlock.
     * Returns candidate details or null if no compatible dock is in range.
     * @param {number} thisBlock - index of dragged block
     * @returns {{ targetBlock: number, connectionIndex: number, dockX: number, dockY: number } | null}
     */
    findDockCandidate(thisBlock) {
        const blocks = this.blocks;
        if (thisBlock === null || !blocks.blockList || !blocks.blockList[thisBlock]) {
            return null;
        }

        const myBlock = blocks.blockList[thisBlock];
        if (
            !myBlock.docks ||
            myBlock.docks.length === 0 ||
            !myBlock.docks[0] ||
            !myBlock.container
        ) {
            return null;
        }

        const x1 = myBlock.container.x + myBlock.docks[0][0];
        const y1 = myBlock.container.y + myBlock.docks[0][1];

        let min = (MINIMUMDOCKDISTANCE / DEFAULTBLOCKSCALE) * blocks.blockScale;
        const blkType = myBlock.docks[0][2];

        let candidate = null;

        const nearby =
            typeof blocks._getNearbyBlocks === "function"
                ? blocks._getNearbyBlocks(x1, y1)
                : Object.keys(blocks.blockList).map(Number);

        for (let bi = 0; bi < nearby.length; bi++) {
            const b = nearby[bi];
            if (b === thisBlock) continue;

            const targetBlock = blocks.blockList[b];
            if (!this._isUsableTargetBlock(targetBlock)) {
                continue;
            }

            const start = this._getDockStartIndex(targetBlock);

            for (let i = start; i < targetBlock.connections.length; i++) {
                if (i >= targetBlock.docks.length) break;

                if (this._isUsableTargetDock(targetBlock, i, blkType)) {
                    const x2 = targetBlock.container.x + targetBlock.docks[i][0];
                    const y2 = targetBlock.container.y + targetBlock.docks[i][1];
                    const dist = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
                    if (dist < min) {
                        min = dist;
                        candidate = {
                            targetBlock: b,
                            connectionIndex: i,
                            dockX: x2,
                            dockY: y2
                        };
                    }
                }
            }
        }

        return candidate;
    }

    /**
     * Whether block `blk` may not be dragged out of its note: a Silence block, the vspace
     * attached to one, or any block above one in its stack. This is the rule the pointer
     * applies when a block is picked up, so keyboard moves honour it too.
     * @param {number} blk - Block index.
     * @public
     * @returns {boolean}
     */
    isSilenceProtected(blk) {
        const blockList = this.blocks.blockList;
        const block = blockList && blockList[blk];
        if (!block) {
            return false;
        }
        if (block.name === "rest2") {
            return true;
        }
        let check = this._stackSuccessor(block);
        for (let guard = 0; check && guard < blockList.length; guard++) {
            if (check.name === "rest2") {
                return true;
            }
            check = this._stackSuccessor(check);
        }
        return false;
    }

    /**
     * The block that follows `b` in its stack. A flow block's successor is the connection
     * behind its closing flow dock; everything before that is an argument or clamp body, and a
     * value block has only its parent. Some flow blocks (vspace, case) use their own dock
     * types for the same two ends.
     * @param {Object} b - A block.
     * @private
     * @returns {Object|null}
     */
    _stackSuccessor(b) {
        const flowTop = ["out", "vspaceout", "caseout"];
        const flowBottom = ["in", "vspacein", "casein"];
        if (!b || !b.connections || !b.docks || !b.docks[0] || !flowTop.includes(b.docks[0][2])) {
            return null;
        }
        const last = Math.min(b.connections.length, b.docks.length) - 1;
        if (last < 1 || !flowBottom.includes(b.docks[last][2])) {
            return null;
        }
        return this.blocks.blockList[b.connections[last]] || null;
    }

    /**
     * Count the blocks that follow `blk` in its own stack, not counting its arguments or the
     * contents of its clamps.
     * @param {number} blk - Block index.
     * @public
     * @returns {number}
     */
    countBlocksBelow(blk) {
        const blockList = this.blocks.blockList;
        let count = 0;
        let check = this._stackSuccessor(blockList && blockList[blk]);
        for (let guard = 0; check && guard < blockList.length; guard++) {
            count += 1;
            check = this._stackSuccessor(check);
        }
        return count;
    }

    /**
     * Find all legal keyboard drop targets across the workspace for block `blk`.
     * Ignores distance, excludes `blk`'s own drag group, orders stacks in reading
     * order (with the current dock first if connected). An attached block gets a final
     * `{ ownStack: true }`; a block that is already a stack of its own gets a first
     * `{ stay: true }`. Returns no targets for a block that may not be moved.
     * @param {number} blk - Block index to move.
     * @public
     * @returns {Array<{ targetBlock: number, connectionIndex: number, dockX: number, dockY: number } | { ownStack: true }>}
     */
    findKeyboardDropTargets(blk) {
        const blocks = this.blocks;
        if (blk === null || blk === undefined || !blocks.blockList || !blocks.blockList[blk]) {
            return [];
        }

        const myBlock = blocks.blockList[blk];
        if (
            !myBlock.docks ||
            myBlock.docks.length === 0 ||
            !myBlock.docks[0] ||
            !myBlock.container
        ) {
            return [];
        }
        // Hat blocks (Start, Action, ...) have no top dock, so they cannot be placed anywhere.
        if (myBlock.docks[0][2] === "unavailable" || this.isSilenceProtected(blk)) {
            return [];
        }

        this.findDragGroup(blk);
        const excluded = new Set(blocks.dragGroup);
        excluded.add(blk);

        const blkType = myBlock.docks[0][2];
        const targets = [];

        for (let b = 0; b < blocks.blockList.length; b++) {
            if (excluded.has(b)) continue;

            const targetBlock = blocks.blockList[b];
            if (!this._isUsableTargetBlock(targetBlock)) continue;

            const start = this._getDockStartIndex(targetBlock);
            for (let i = start; i < targetBlock.connections.length; i++) {
                if (i >= targetBlock.docks.length) break;

                if (this._isUsableTargetDock(targetBlock, i, blkType)) {
                    targets.push({
                        targetBlock: b,
                        connectionIndex: i,
                        dockX: targetBlock.container.x + targetBlock.docks[i][0],
                        dockY: targetBlock.container.y + targetBlock.docks[i][1]
                    });
                }
            }

            // Add sibling argument docks for keyboard navigation when appropriate
            // This enables arrow key movement between blocks within the same parent block
            const myDockType = myBlock.docks[0][2];
            
            // Check if we have inline blocks in both flow directions (top/bottom)
            const hasInlineInFlowTop = 
                myDockType === "vspacein" &&
                targetBlock.docks.some(dock => ["out", "vspaceout", "caseout"].includes(dock[2]) && dock[2] === "inline");
            
            const hasInlineInFlowBottom = 
                myDockType === "vspaceout" &&
                targetBlock.docks.some(dock => ["in", "vspacein", "casein"].includes(dock[2]) && dock[2] === "inline");
            
            const blockHasInlineArgs = hasInlineInFlowTop || hasInlineInFlowBottom;

            if (blockHasInlineArgs) {
                const myConnections = [];
                for (let i = start; i < targetBlock.docks.length; i++) {
                    if (i >= targetBlock.connections.length) break;

                    if (this._isUsableTargetDock(targetBlock, i, blkType)) {
                        myConnections.push(i);
                    }
                }

                for (const idx of myConnections) {
                    targets.push({
                        targetBlock: b,
                        connectionIndex: idx,
                        dockX: targetBlock.container.x + targetBlock.docks[idx][0],
                        dockY: targetBlock.container.y + targetBlock.docks[idx][1]
                    });
                }
            }
        }

        const isConnected =
            myBlock.connections &&
            myBlock.connections[0] !== null &&
            myBlock.connections[0] !== undefined;
        const currentParent = isConnected ? myBlock.connections[0] : null;
        const isCurrentTarget = t =>
            isConnected &&
            t.targetBlock === currentParent &&
            blocks.blockList[currentParent] &&
            blocks.blockList[currentParent].connections &&
            blocks.blockList[currentParent].connections[t.connectionIndex] === blk;

        const topByBlock = new Map();
        const getTopInfo = blockIdx => {
            if (!topByBlock.has(blockIdx)) {
                const topIdx =
                    typeof blocks.findTopBlock === "function"
                        ? blocks.findTopBlock(blockIdx)
                        : blockIdx;
                const resolvedIdx =
                    topIdx !== null && topIdx !== undefined && blocks.blockList[topIdx]?.container
                        ? topIdx
                        : blockIdx;
                topByBlock.set(blockIdx, {
                    idx: resolvedIdx,
                    container: blocks.blockList[resolvedIdx].container
                });
            }
            return topByBlock.get(blockIdx);
        };
        for (let t = 0; t < targets.length; t++) {
            getTopInfo(targets[t].targetBlock);
        }

        targets.sort((a, b) => {
            const aCurrent = isCurrentTarget(a);
            const bCurrent = isCurrentTarget(b);
            if (aCurrent !== bCurrent) {
                return aCurrent ? -1 : 1;
            }
            const topA = topByBlock.get(a.targetBlock);
            const topB = topByBlock.get(b.targetBlock);
            if (topA.container.y !== topB.container.y) {
                return topA.container.y - topB.container.y;
            }
            if (topA.container.x !== topB.container.x) {
                return topA.container.x - topB.container.x;
            }
            if (topA.idx !== topB.idx) {
                return topA.idx - topB.idx;
            }
            if (a.dockY !== b.dockY) {
                return a.dockY - b.dockY;
            }
            if (a.dockX !== b.dockX) {
                return a.dockX - b.dockX;
            }
            if (a.targetBlock !== b.targetBlock) {
                return a.targetBlock - b.targetBlock;
            }
            return a.connectionIndex - b.connectionIndex;
        });

        if (isConnected) {
            targets.push({ ownStack: true });
        } else {
            // A block that is already a stack of its own starts at "where it is now", so
            // picking it up and dropping it straight away changes nothing.
            targets.unshift({ stay: true });
            if (targets.length === 1) {
                return [];
            }
        }

        return targets;
    }

    /**
     * Find where to put block `blk` and its group when it is detached into a stack of its own:
     * the closest free space beside where it is now that is also on screen. Falls back to the
     * right of every block in the workspace when no such space is found.
     * @param {number} blk - Block index (its drag group must already be computed).
     * @private
     * @returns {{ dx: number, dy: number }}
     */
    _findFreeOffset(blk) {
        const blocks = this.blocks;
        const myBlock = blocks.blockList[blk];
        const group = new Set(blocks.dragGroup);
        group.add(blk);
        const boxOf = block => {
            const scaleX = Math.abs(block.container.scaleX || 1);
            const scaleY = Math.abs(block.container.scaleY || 1);
            const width = typeof block.width === "number" ? block.width * scaleX : 0;
            const height = typeof block.height === "number" ? block.height * scaleY : 0;
            return {
                left: block.container.x,
                top: block.container.y,
                right: block.container.x + width,
                bottom: block.container.y + height
            };
        };
        let mine = null;
        const others = [];
        let maxRight = myBlock.container.x + myBlock.docks[0][0];
        for (let b = 0; b < blocks.blockList.length; b++) {
            const block = blocks.blockList[b];
            if (!block || block.trash || !block.container) continue;
            const box = boxOf(block);
            if (group.has(b)) {
                mine = mine
                    ? {
                          left: Math.min(mine.left, box.left),
                          top: Math.min(mine.top, box.top),
                          right: Math.max(mine.right, box.right),
                          bottom: Math.max(mine.bottom, box.bottom)
                      }
                    : box;
                continue;
            }
            others.push(box);
            maxRight = Math.max(maxRight, box.right);
            if (Array.isArray(block.docks)) {
                for (let d = 0; d < block.docks.length; d++) {
                    if (block.docks[d]) {
                        maxRight = Math.max(maxRight, block.container.x + block.docks[d][0]);
                    }
                }
            }
        }

        const minDistSq =
            (MINIMUMDOCKDISTANCE / DEFAULTBLOCKSCALE) * (blocks.blockScale || DEFAULTBLOCKSCALE);
        const margin = Math.max(80, Math.ceil(Math.sqrt(Math.max(0, minDistSq))) + 40);

        if (mine) {
            const width = mine.right - mine.left;
            const height = mine.bottom - mine.top;
            const view =
                typeof blocks._getWorkspaceViewport === "function"
                    ? blocks._getWorkspaceViewport()
                    : null;
            // Keep a margin around every other block so the dropped group cannot land within
            // snapping range of one of their docks and attach itself by accident.
            const isFree = (left, top) =>
                !others.some(
                    o =>
                        left < o.right + margin &&
                        left + width > o.left - margin &&
                        top < o.bottom + margin &&
                        top + height > o.top - margin
                );
            const isVisible = (left, top) =>
                !view ||
                (left >= view.left &&
                    top >= view.top &&
                    left + width <= view.right &&
                    top + height <= view.bottom);
            // Beside it first, then in the same column further up or down.
            const lefts = [mine.right + margin, mine.left - width - margin, mine.left];
            for (let row = 0; row <= 20; row++) {
                const tops =
                    row === 0 ? [mine.top] : [mine.top + row * margin, mine.top - row * margin];
                for (const top of tops) {
                    for (const left of lefts) {
                        if (row === 0 && left === mine.left) continue;
                        if (isFree(left, top) && isVisible(left, top)) {
                            return { dx: left - mine.left, dy: top - mine.top };
                        }
                    }
                }
            }
        }
        return { dx: maxRight + margin - (myBlock.container.x + myBlock.docks[0][0]), dy: 0 };
    }

    /**
     * Drop block `blk` (and its attached group) onto a chosen keyboard target,
     * recomputing coordinates from live workspace positions and settling docks
     * like a mouse drop. Returns `false` if the target is no longer valid.
     * @param {number} blk - Block index to drop.
     * @param {{ targetBlock?: number, connectionIndex?: number, ownStack?: boolean }} target
     * @public
     * @returns {Promise<boolean>}
     */
    async dropBlockAtTarget(blk, target) {
        const blocks = this.blocks;
        if (!target || blk === null || blk === undefined || !blocks.blockList) {
            if (typeof blocks?.hideSnapIndicator === "function") {
                blocks.hideSnapIndicator();
            }
            return false;
        }
        const myBlock = blocks.blockList[blk];
        if (
            !myBlock ||
            myBlock.trash ||
            !myBlock.container ||
            !myBlock.docks ||
            myBlock.docks.length === 0 ||
            !myBlock.docks[0] ||
            this.isSilenceProtected(blk)
        ) {
            if (typeof blocks.hideSnapIndicator === "function") {
                blocks.hideSnapIndicator();
            }
            return false;
        }

        let dx = 0;
        let dy = 0;

        if (target.stay) {
            // Already a stack of its own: nothing moves and nothing is added to the undo history.
            if (typeof blocks.hideSnapIndicator === "function") {
                blocks.hideSnapIndicator();
            }
            return true;
        }

        if (target.ownStack) {
            this.findDragGroup(blk);
            const offset = this._findFreeOffset(blk);
            dx = offset.dx;
            dy = offset.dy;
        } else {
            this.findDragGroup(blk);
            const excluded = new Set(blocks.dragGroup);
            excluded.add(blk);

            const targetBlock = blocks.blockList[target.targetBlock];
            const slot = target.connectionIndex;
            const dockUsable =
                !excluded.has(target.targetBlock) &&
                this._isUsableTargetBlock(targetBlock) &&
                Number.isInteger(slot) &&
                slot >= this._getDockStartIndex(targetBlock) &&
                slot < targetBlock.connections.length &&
                slot < targetBlock.docks.length &&
                this._isUsableTargetDock(targetBlock, slot, myBlock.docks[0][2]);

            if (!dockUsable) {
                if (typeof blocks.hideSnapIndicator === "function") {
                    blocks.hideSnapIndicator();
                }
                return false;
            }

            const dockX = targetBlock.container.x + targetBlock.docks[slot][0];
            const dockY = targetBlock.container.y + targetBlock.docks[slot][1];
            dx = dockX - (myBlock.container.x + myBlock.docks[0][0]);
            dy = dockY - (myBlock.container.y + myBlock.docks[0][1]);
        }

        blocks.dragStartX = myBlock.container.x;
        blocks.dragStartY = myBlock.container.y;
        blocks.moveStackRelative(blk, dx, dy);

        const result = blocks.blockMoved(blk, true, target.ownStack ? null : target);
        if (result && typeof result.then === "function") {
            await result;
        }
        const topBlock = typeof blocks.findTopBlock === "function" ? blocks.findTopBlock(blk) : blk;
        blocks.adjustDocks(topBlock ?? blk, true);
        if (typeof blocks.hideSnapIndicator === "function") {
            blocks.hideSnapIndicator();
        }
        return true;
    }

    /**
     * Handle connections when blocks are moved.
     * @param - thisBlock -new variable
     * @param {boolean} [recordDockChange] - Also record the move in the undo history when the
     *   block ends up docked somewhere else without having moved on the canvas, as happens
     *   when a keyboard drop lands on a dock at the block's own position.
     * @param {{ targetBlock: number, connectionIndex: number, exact?: boolean } | null} [preferredTarget] - The dock
     *   a keyboard drop chose. When several docks sit at the same spot it wins the tie, instead
     *   of the first one found. Trash restoration sets exact to exclude all other docks.
     *   Pointer drops leave the target unset and keep nearest-dock selection.
     * @public
     * @returns {void}
     */
    async blockMoved(thisBlock, recordDockChange = false, preferredTarget = null) {
        const blocks = this.blocks;
        if (typeof blocks.hideSnapIndicator === "function") {
            blocks.hideSnapIndicator();
        }

        // Record position changes for undo/redo
        let move = null;
        if (blocks.dragStartX !== undefined && blocks.dragStartY !== undefined) {
            const myBlock = blocks.blockList[thisBlock];
            if (myBlock && myBlock.container) {
                if (
                    recordDockChange ||
                    myBlock.container.x !== blocks.dragStartX ||
                    myBlock.container.y !== blocks.dragStartY
                ) {
                    if (!blocks.isUndoingOrRedoing) {
                        move = {
                            type: "move",
                            blockId: thisBlock,
                            oldX: blocks.dragStartX,
                            oldY: blocks.dragStartY,
                            newX: myBlock.container.x,
                            newY: myBlock.container.y,
                            from: blocks.dockOf(myBlock),
                            bottom:
                                myBlock.docks[0][2] === "out"
                                    ? blocks.findBottomBlock(thisBlock)
                                    : null
                        };
                    }
                }
            }
            blocks.dragStartX = undefined;
            blocks.dragStartY = undefined;
        }
        /**
         * When a block is moved, we have to check the following:
         * (0) Is it inside of a expandable block?
         *     Is it connected to a collapsed block?
         *     Is it an arg inside an arg clamp?
         * (1) Is it an arg block connected to a two-arg block?
         * (2) Disconnect its connection[0];
         * (3) Look for a new connection;
         *     Is it potentially an arg inside an arg clamp?
         * (4) Is it an arg block connected to a 2-arg block?
         * (5) Is it a pitch block being inserted or removed from
         *     a Note clamp? In which case, we may have to remove
         *     or add a silence block.
         * (6) Is it the name of an action block? In which case we
         *     need to check to see if we need to rename it.
         * (7) Is it the name of a storein block? In which case we
         *     need to check to see if we need to add a palette entry.
         * (8) Is it a case or default block? We need to make sure that
         *     they are inside a switch block.
         * (9) And we need to recheck if it inside of a expandable block.
         */
        const initialTopBlock = blocks.findTopBlock(thisBlock);
        /** Find any containing expandable blocks. */
        blocks.clampBlocksToCheck = [];
        if (thisBlock === null) {
            console.debug("blockMoved called with null block.");
            blocks.isBlockMoving = false;
            return;
        }

        let blk = blocks.insideExpandableBlock(thisBlock);
        let expandableLoopCounter = 0;

        let parentblk = null;
        if (blk !== null) {
            parentblk = blk;
        }

        let actionCheck = false;

        while (blk !== null) {
            expandableLoopCounter += 1;
            if (expandableLoopCounter > 2 * blocks.blockList.length) {
                console.debug("Infinite loop encountered checking for expandables?");
                break;
            }

            if (blocks.blockList[blk].name === "ifthenelse") {
                blocks.clampBlocksToCheck.push([blk, 0]);
                blocks.clampBlocksToCheck.push([blk, 1]);
            } else {
                blocks.clampBlocksToCheck.push([blk, 0]);
            }
            blk = blocks.insideExpandableBlock(blk);
        }

        blocks._checkTwoArgBlocks = [];
        const checkArgBlocks = [];
        const myBlock = blocks.blockList[thisBlock];
        if (myBlock === null || myBlock === undefined) {
            console.debug("null block found in blockMoved method: " + thisBlock);
            blocks.isBlockMoving = false;
            return;
        }

        const c = myBlock.connections[0];
        let cBlock;
        if (c !== null) {
            cBlock = blocks.blockList[c];
        }

        /** If it is an arg block, where is it coming from? */
        if (myBlock.isArgBlock() && c !== null) {
            let currentBlk = thisBlock;
            let currentParent = c;
            while (currentParent !== null) {
                const parentBlock = blocks.blockList[currentParent];
                if (!parentBlock) break;

                const isTwoArg =
                    (typeof parentBlock.isTwoArgBlock === "function" &&
                        parentBlock.isTwoArgBlock()) ||
                    (typeof parentBlock.isArgClamp === "function" && parentBlock.isArgClamp()) ||
                    (typeof parentBlock.isArgBlock === "function" &&
                        parentBlock.isArgBlock() &&
                        typeof parentBlock.isExpandableBlock === "function" &&
                        parentBlock.isExpandableBlock());

                if (isTwoArg) {
                    if (
                        parentBlock.connections[1] === currentBlk ||
                        parentBlock.connections[2] === currentBlk
                    ) {
                        if (!blocks._checkTwoArgBlocks.includes(currentParent)) {
                            blocks._checkTwoArgBlocks.push(currentParent);
                        }
                    }
                }

                if (
                    typeof parentBlock.isArgumentLikeBlock === "function" &&
                    parentBlock.isArgumentLikeBlock() &&
                    parentBlock.connections[0] !== null
                ) {
                    currentBlk = currentParent;
                    currentParent = parentBlock.connections[0];
                } else {
                    break;
                }
            }
        }

        /** Get widget window's title */
        const widgetTitle = document.getElementsByClassName("wftTitle");

        /** Disconnect from connection[0] (both sides of the connection). */
        if (c !== null) {
            /** Disconnect both ends of the connection. */
            for (let i = 1; i < cBlock.connections.length; i++) {
                if (cBlock.connections[i] === thisBlock) {
                    cBlock.connections[i] = null;
                    break;
                }
            }

            myBlock.connections[0] = null;
            blocks.raiseStackToTop(thisBlock);

            // Reinit open widgets listed in widgetWindows.REINIT_WIDGET_TITLES.
            // Only lock after title matches staticLabels[0].
            let lockInit = false;
            for (let x = 0; x < widgetTitle.length; x++) {
                if (lockInit) {
                    break;
                }
                const title = widgetTitle[x].textContent.trim();
                if (!widgetWindows.isReinitWidgetTitle(title)) {
                    continue;
                }
                const topProto = blocks.blockList[initialTopBlock].protoblock;
                if (topProto && topProto.staticLabels && topProto.staticLabels[0] === title) {
                    lockInit = true;
                    blocks.reInitWidget(initialTopBlock, 1500);
                }
            }
        }

        /** Look for a new connection. */
        const x1 = myBlock.container.x + myBlock.docks[0][0];
        const y1 = myBlock.container.y + myBlock.docks[0][1];

        /** Find the nearest dock; if it is close enough, make the connection. */
        let newBlock = null;
        let newConnection = null;
        let min = (MINIMUMDOCKDISTANCE / DEFAULTBLOCKSCALE) * blocks.blockScale;
        const blkType = myBlock.docks[0][2];

        /** Is the added block above or below? */
        let insertAfterDefault = true;

        // Use spatial grid for O(1) neighbor lookup instead of full blockList scan
        const nearby = preferredTarget?.exact
            ? [preferredTarget.targetBlock]
            : blocks._getNearbyBlocks(x1, y1);

        for (let bi = 0; bi < nearby.length; bi++) {
            const b = nearby[bi];

            /** Don't connect to yourself. */
            if (b === thisBlock) {
                continue;
            }

            /** Skip an index the spatial grid returned for a block that no
             *  longer exists (defense in depth alongside the fix for #8610:
             *  disposeBlock keeps the grid in sync, but this guard protects
             *  against any future path that forgets to). */
            if (!blocks.blockList[b]) {
                continue;
            }

            /** Don't connect to a collapsed block. */
            if (blocks.blockList[b].inCollapsed) {
                continue;
            }

            const targetBlock = blocks.blockList[b];
            if (
                targetBlock &&
                typeof targetBlock.isCollapsible === "function" &&
                targetBlock.isCollapsible()
            ) {
                if (
                    typeof targetBlock.isInlineCollapsible === "function" &&
                    !targetBlock.isInlineCollapsible()
                ) {
                    if (targetBlock.collapsed) {
                        continue;
                    }
                }
            }

            /** Don't connect to a block in the trash. */
            if (blocks.blockList[b].trash) {
                continue;
            }

            /** Does this every happen? Or is there always a hidden block below? */

            let start = 1;
            if (blocks.blockList[b].isInlineCollapsible() && blocks.blockList[b].collapsed) {
                /** Only try docking to last connection of inline collapsed blocks. */
                start = blocks.blockList[b].connections.length - 1;
            }

            const ILLEGAL_BOUNCE_DIST = 400; // squared distance (20px)
            let bounced = false;

            for (let i = start; i < blocks.blockList[b].connections.length; i++) {
                /**
                 * When converting from Python projects to JS format,
                 * sometimes extra null connections are added. We need
                 * to ignore them.
                 */
                if (i === blocks.blockList[b].docks.length) {
                    break;
                }

                if (
                    i === blocks.blockList[b].connections.length - 1 &&
                    blocks.blockList[b].connections[i] !== null &&
                    blocks.blockList[blocks.blockList[b].connections[i]].isNoHitBlock()
                ) {
                    /**
                     * Don't break the connection between a block and
                     * a hidden block below it.
                     */
                    continue;
                } else if (
                    ["backward", "status"].includes(blocks.blockList[b].name) &&
                    i === 1 &&
                    blocks.blockList[b].connections[1] !== null &&
                    blocks.blockList[blocks.blockList[b].connections[1]].isNoHitBlock()
                ) {
                    /**
                     * Don't break the connection between a backward
                     * block and a hidden block attached to its clamp.
                     */
                    continue;
                } else if (
                    blocks.blockList[b].name === "action" &&
                    i === 2 &&
                    blocks.blockList[b].connections[2] !== null &&
                    blocks.blockList[blocks.blockList[b].connections[2]].isNoHitBlock()
                ) {
                    /**
                     * Don't break the connection between an action
                     * block and a hidden block attached to its clamp.
                     */
                    continue;
                }

                // Trash recovery must not snap to a different, nearby socket.
                if (preferredTarget?.exact && i !== preferredTarget.connectionIndex) continue;

                /** Look for available connections. */
                if (blocks._testConnectionType(blkType, blocks.blockList[b].docks[i][2])) {
                    const x2 = blocks.blockList[b].container.x + blocks.blockList[b].docks[i][0];
                    const y2 = blocks.blockList[b].container.y + blocks.blockList[b].docks[i][1];
                    const dist = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
                    const isPreferred =
                        preferredTarget !== null &&
                        preferredTarget.targetBlock === b &&
                        preferredTarget.connectionIndex === i;
                    if (dist < min || (isPreferred && dist === min)) {
                        newBlock = b;
                        newConnection = i;
                        min = dist;
                    }
                } else {
                    // Bounce away from illegal connection if the distance was small.
                    if (!myBlock.isDragging) {
                        const x2 =
                            blocks.blockList[b].container.x + blocks.blockList[b].docks[i][0];
                        const y2 =
                            blocks.blockList[b].container.y + blocks.blockList[b].docks[i][1];

                        const dx = x2 - x1;
                        const dy = y2 - y1;
                        const dist = dx * dx + dy * dy;

                        if (!bounced && dist < ILLEGAL_BOUNCE_DIST) {
                            console.debug("cannot connect these two block types");

                            const distance = Math.sqrt(dist) || 0.0001;
                            const bounceFactor = 60;

                            // Snap back first
                            if (myBlock.lastGoodX !== undefined) {
                                myBlock.container.x = myBlock.lastGoodX;
                                myBlock.container.y = myBlock.lastGoodY;
                            }

                            // Directional push away from illegal dock based on block type
                            if (myBlock.isArgBlock()) {
                                // Arg blocks bounce to the right
                                myBlock.container.x += bounceFactor;
                            } else {
                                // Flow blocks bounce below and to the right
                                myBlock.container.x += bounceFactor * 0.7;
                                myBlock.container.y += bounceFactor;
                            }

                            blocks._updateSpatialGrid(thisBlock);
                            bounced = true;
                        }
                    }
                }
            }
        }

        if (newBlock !== null) {
            const n = blocks._countBlocksInStack(blocks.findTopBlock(newBlock));
            if (n > LONGSTACK) {
                blocks.activity.errorMsg(_("Consider breaking this stack into parts."));
            }

            /** We found a match. */
            // Announce the connection to screen readers (screen reader only,
            // no visual message), mirroring the "picked up" drag announcement.
            const movedLabel =
                (myBlock.protoblock &&
                    myBlock.protoblock.staticLabels &&
                    myBlock.protoblock.staticLabels[0]) ||
                myBlock.name;
            const targetLabel =
                (blocks.blockList[newBlock].protoblock &&
                    blocks.blockList[newBlock].protoblock.staticLabels &&
                    blocks.blockList[newBlock].protoblock.staticLabels[0]) ||
                blocks.blockList[newBlock].name;
            announceToScreenReader(
                _("connected") + " " + movedLabel + " " + _("to") + " " + targetLabel
            );
            myBlock.connections[0] = newBlock;
            const connection = blocks.blockList[newBlock].connections[newConnection];
            let bottom;

            if (connection === null) {
                if (blocks.blockList[newBlock].isArgClamp()) {
                    /** If it is an arg clamp, we may have to adjust the slot size. */
                    if (blocks.blockList[newBlock].isArgumentLikeBlock() && newConnection === 1) {
                        /** pass */
                    } else if (
                        ["doArg", "nameddoArg"].includes(blocks.blockList[newBlock].name) &&
                        newConnection === blocks.blockList[newBlock].connections.length - 1
                    ) {
                        /** pass */
                    } else {
                        /** Get the size of the block we are inserting adding. */

                        const size = blocks._getBlockSize(thisBlock);
                        /** Get the current slot list. */
                        const slotList = blocks.blockList[newBlock].argClampSlots;
                        let si = newConnection - 1;
                        /** Which slot is this block in? */
                        if (blocks.blockList[newBlock].isArgumentLikeBlock()) {
                            si = newConnection - 2;
                        }

                        if (slotList[si] !== size) {
                            slotList[si] = size;
                            blocks.blockList[newBlock].updateArgSlots(slotList);
                        }
                    }
                }
            } else {
                /**
                 * Three scenarios in which we may be overriding an
                 * existing connection:
                 * (1) if it is an argClamp, add a new slot below the
                 *     current block;
                 * (2) if it is an arg block, replace it; or
                 * (3) if it is a flow block, insert it into the flow.
                 * A few corner cases: Whenever we connect (or disconnect)
                 * from an action block (c[1] arg), we need to ensure we have
                 * a unique action name; Whenever we connect to a newnote
                 * block (c[2] flow), we need to ensure we have either a silence
                 * block or a pitch block. And if we are connecting to a
                 * storein block, we need to ensure that there is a palette
                 * entry for the new namedbox.
                 */
                insertAfterDefault = false;
                if (blocks.blockList[newBlock].isArgClamp()) {
                    if (blocks.blockList[newBlock].isArgumentLikeBlock() && newConnection === 1) {
                        /**
                         * If it is the action name then treat it like
                         * a standard replacement.
                         */
                        blocks.blockList[connection].connections[0] = null;
                        this.findDragGroup(connection);
                        for (let c = 0; c < blocks.dragGroup.length; c++) {
                            this.moveBlockRelative(blocks.dragGroup[c], 40, 40);
                        }
                    } else if (
                        ["doArg", "nameddoArg"].includes(blocks.blockList[newBlock].name) &&
                        newConnection === blocks.blockList[newBlock].connections.length - 1
                    ) {
                        /** If it is the bottom of the flow, insert as usual. */
                        bottom = blocks.findBottomBlock(thisBlock);
                        blocks.blockList[connection].connections[0] = bottom;
                        blocks.blockList[bottom].connections[
                            blocks.blockList[bottom].connections.length - 1
                        ] = connection;
                    } else {
                        /**
                         * Move the block in the current slot down one
                         * slot (cascading and creating a new slot if
                         * necessary).
                         */
                        /** Get the size of the block we are inserting adding. */
                        const size = blocks._getBlockSize(thisBlock);

                        /** Get the current slot list. */
                        const slotList = blocks.blockList[newBlock].argClampSlots;
                        /** Remember the slots as they were, so undo can put them back. */
                        if (move) {
                            move.argClampBefore = blocks._snapshotArgSlots(newBlock);
                        }
                        /** Which slot is this block in? */
                        const ci = newConnection;
                        let si = ci - 1;
                        if (blocks.blockList[newBlock].isArgumentLikeBlock()) {
                            si = ci - 2;
                        }

                        let emptySlot = null;
                        let emptyConnection = null;
                        /** Is there an empty slot below? */
                        for (let slot = si + 1; slot < slotList.length; slot++) {
                            const candidateConnection = ci + slot - si;
                            if (
                                blocks.blockList[newBlock].connections[candidateConnection] === null
                            ) {
                                emptySlot = slot;
                                emptyConnection = candidateConnection;
                                break;
                            }
                        }

                        if (emptyConnection === null) {
                            slotList.push(1);
                            if (blocks.blockList[newBlock].name !== "makeblock") {
                                blocks._newLocalArgBlock(slotList.length);
                            }

                            emptySlot = slotList.length - 1;
                            blocks.blockList[newBlock].connections.push(null);
                            emptyConnection = blocks.blockList[newBlock].connections.length - 1;
                        }

                        /** Slide everything down one slot. */
                        for (let i = emptySlot; i > si + 1; i--) {
                            slotList[i] = slotList[i - 1];
                        }

                        for (let i = emptyConnection; i > ci + 1; i--) {
                            blocks.blockList[newBlock].connections[i] =
                                blocks.blockList[newBlock].connections[i - 1];
                        }
                        /** The new block is added below the current connection... */
                        newConnection += 1;
                        /** Set its slot size too. */
                        slotList[si + 1] = size;

                        blocks.blockList[newBlock].updateArgSlots(slotList);
                    }
                } else if (myBlock.isArgBlock()) {
                    blocks.blockList[connection].connections[0] = null;
                    if (move) {
                        move.displaced = connection;
                    }

                    /** If we are replacing an arg block, put certain default blocks in the trash */
                    if (
                        [
                            "number",
                            "solfege",
                            "eastindiansolfege",
                            "scaledegree2",
                            "notename",
                            "text"
                        ].includes(blocks.blockList[connection].name)
                    ) {
                        blocks.sendStackToTrash(blocks.blockList[connection], move === null, {
                            parent: newBlock,
                            slot: newConnection
                        });
                    } else {
                        this.findDragGroup(connection);
                        for (let c = 0; c < blocks.dragGroup.length; c++) {
                            this.moveBlockRelative(blocks.dragGroup[c], 40, 40);
                        }
                    }

                    /** We need to rename the action stack. */
                    if (blocks.blockList[newBlock].name === "action") {
                        actionCheck = true;

                        if (myBlock.value !== blocks.blockList[connection].value) {
                            /**
                             * Temporarily disconnect to ensure we don't
                             * find myBlock when looking for a unique name.
                             */
                            const c = myBlock.connections[0];
                            myBlock.connections[0] = null;
                            let name = blocks.findUniqueActionName(myBlock.value);
                            myBlock.connections[0] = c;

                            if (name !== myBlock.value) {
                                myBlock.value = name;
                                let label = name;
                                if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                                    label = label.slice(0, STRINGLEN) + "...";
                                }
                                myBlock.text.text = label;
                                myBlock.container.updateCache();
                            }

                            await delayExecution(75);
                            /**
                             * A previously disconnected name may have left
                             * an entry in the palette we need to remove.
                             */
                            name = blocks.blockList[connection].value;
                            if (blocks.protoBlockDict["myDo_" + name] !== undefined) {
                                delete blocks.protoBlockDict["myDo_" + name];
                                blocks.activity.palettes.dict["action"].hideMenu(true);
                            }
                            blocks.activity.palettes.removeActionPrototype(name);

                            const metadata = blocks.actionMetadata(newBlock);
                            blocks.newNameddoBlock(
                                myBlock.value,
                                metadata.hasReturn,
                                metadata.hasArgs
                            );

                            blocks.renameNameddos(
                                blocks.blockList[connection].value,
                                myBlock.value
                            );
                            blocks.renameDos(blocks.blockList[connection].value, myBlock.value);
                        }
                    } else if (blocks.blockList[newBlock].name === "storein") {
                        /** We may need to add new storein and namedo blocks to the palette. */
                        if (newConnection === 1 && myBlock.value !== "box") {
                            /** blocks.newStoreinBlock(myBlock.value); */
                            blocks.newStorein2Block(myBlock.value);
                            blocks.newNamedboxBlock(myBlock.value);
                            await delayExecution(50);
                            blocks.activity.palettes.updatePalettes("boxes");
                        }
                    }
                } else if (myBlock.protoblock.style === "argclamparg") {
                    /** We don't need to do anything special with argclamparg blocks. */
                    /** console.debug("skipping argclamparg"); */
                } else if (!blocks.blockList[thisBlock].isArgFlowClampBlock()) {
                    bottom = blocks.findBottomBlock(thisBlock);
                    blocks.blockList[connection].connections[0] = bottom;
                    blocks.blockList[bottom].connections[
                        blocks.blockList[bottom].connections.length - 1
                    ] = connection;
                } else {
                    console.debug("HOW DID WE GET HERE?");
                }
            }

            blocks.blockList[newBlock].connections[newConnection] = thisBlock;

            /**
             * Remove the silence block (if it is present) after
             * adding a new block inside of a note block.
             */
            if (
                blocks._insideNoteBlock(thisBlock) !== null &&
                blocks.blockList[thisBlock].connections.length > 1
            ) {
                /** If blocks are inserted above the silence block. */
                if (insertAfterDefault) {
                    newBlock = blocks.deletePreviousDefault(thisBlock);
                } else if (bottom) {
                    blocks.deleteNextDefault(bottom);
                }
            }

            /** If we attached a name to an action block, see if we need to rename it. */
            if (blocks.blockList[newBlock].name === "action" && !actionCheck) {
                // Is there already another action block with this name?
                for (let b = 0; b < blocks.blockList.length; b++) {
                    if (b === newBlock) {
                        continue;
                    }

                    if (!blocks.blockList[b] || blocks.blockList[b].trash) {
                        continue;
                    }

                    if (blocks.blockList[b].name === "action") {
                        if (blocks.blockList[b].connections[1] !== null) {
                            if (
                                blocks.blockList[blocks.blockList[b].connections[1]].value ===
                                blocks.blockList[thisBlock].value
                            ) {
                                blocks.blockList[thisBlock].value = blocks.findUniqueActionName(
                                    blocks.blockList[thisBlock].value
                                );
                                let label = blocks.blockList[thisBlock].value;
                                if (getTextWidth(label, "bold 20pt Sans") > TEXTWIDTH) {
                                    label = label.slice(0, STRINGLEN) + "...";
                                }
                                blocks.blockList[thisBlock].text.text = label;
                                blocks.blockList[thisBlock].container.updateCache();
                                const metadata = blocks.actionMetadata(b);
                                blocks.newNameddoBlock(
                                    blocks.blockList[thisBlock].value,
                                    metadata.hasReturn,
                                    metadata.hasArgs
                                );
                                blocks.setActionProtoVisibility(false);
                            }
                        }
                    }
                }
            }

            blocks.adjustDocks(newBlock, true);

            // Graphical feedback for new connection
            this.findDragGroup(thisBlock);
            const blocksToHighlight = [...blocks.dragGroup];
            if (blocks.blockList[newBlock]) {
                blocksToHighlight.push(newBlock);
            }

            blocksToHighlight.forEach(b => {
                if (blocks.blockList[b]) {
                    blocks.blockList[b].highlight();
                }
            });
            blocks.activity.refreshCanvas();

            setTimeout(() => {
                blocksToHighlight.forEach(b => {
                    if (blocks.blockList[b]) {
                        blocks.blockList[b].unhighlight();
                    }
                });
                blocks.activity.refreshCanvas();
            }, 500);

            // Reinit open widgets listed in widgetWindows.REINIT_WIDGET_TITLES
            // when attaching a previously free block into a widget stack.
            let lockInit = false;
            if (c === null) {
                for (let i = 0; i < widgetTitle.length; i++) {
                    if (lockInit) {
                        break;
                    }
                    const title = widgetTitle[i].textContent.trim();
                    if (!widgetWindows.isReinitWidgetTitle(title)) {
                        continue;
                    }
                    const newTopBlock = blocks.findTopBlock(thisBlock);
                    const topProto = blocks.blockList[newTopBlock].protoblock;
                    if (topProto && topProto.staticLabels && topProto.staticLabels[0] === title) {
                        lockInit = true;
                        blocks.reInitWidget(newTopBlock, 1500);
                    }
                }
            }
        }

        /** If it is an arg block, where is it coming from? */
        if (myBlock.isArgumentLikeBlock() && newBlock !== null) {
            let currentBlk = thisBlock;
            let currentParent = newBlock;
            while (currentParent !== null) {
                const parentBlock = blocks.blockList[currentParent];
                if (!parentBlock) break;

                // Find which connection index this block is attached to
                const connectionIndex = parentBlock.connections.indexOf(currentBlk);

                // Guard against invalid index (can happen during drag/undo/intermediate states)
                if (
                    connectionIndex !== -1 &&
                    typeof parentBlock.getLayoutUpdateType === "function"
                ) {
                    // Ask the parent block what type of layout update it needs for this connection
                    const updateType = parentBlock.getLayoutUpdateType(connectionIndex);

                    if (updateType === "ARG") {
                        if (!blocks._checkTwoArgBlocks.includes(currentParent)) {
                            blocks._checkTwoArgBlocks.push(currentParent);
                        }
                    } else if (updateType === "FLOW") {
                        if (!checkArgBlocks.includes(currentParent)) {
                            checkArgBlocks.push(currentParent);
                        }
                    }
                }

                if (
                    typeof parentBlock.isArgumentLikeBlock === "function" &&
                    parentBlock.isArgumentLikeBlock() &&
                    parentBlock.connections[0] !== null
                ) {
                    currentBlk = currentParent;
                    currentParent = parentBlock.connections[0];
                } else {
                    break;
                }
            }
        }

        blocks.addDefaultBlock(parentblk, thisBlock, actionCheck);

        /**
         * Put block adjustments inside a slight delay to make the
         * addition/subtraction of vspace and changes of block shape
         * appear less abrupt (and it can be a little racy).
         * If we changed the contents of a arg block, we may need a vspace.
         */
        if (checkArgBlocks.length > 0) {
            for (let i = 0; i < checkArgBlocks.length; i++) {
                blocks._addRemoveVspaceBlock(checkArgBlocks[i]);
            }
        }

        /** If we changed the contents of a two-arg block, we need to adjust it. */
        if (blocks._checkTwoArgBlocks.length > 0) {
            blocks._adjustExpandableTwoArgBlock(blocks._checkTwoArgBlocks);
        }

        /** First, adjust the docks for any blocks that may have had a vspace added. */
        for (let i = 0; i < checkArgBlocks.length; i++) {
            blocks.adjustDocks(checkArgBlocks[i], true);
        }

        /** Next, recheck if the connection is inside of a expandable block. */
        blk = blocks.insideExpandableBlock(thisBlock);
        expandableLoopCounter = 0;
        while (blk !== null) {
            /** Extra check for malformed data. */
            expandableLoopCounter += 1;
            if (expandableLoopCounter > 2 * blocks.blockList.length) {
                console.debug("Infinite loop checking for expandables?");

                console.debug(blocks.blockList);
                break;
            }

            if (blocks.blockList[blk].name === "ifthenelse") {
                blocks.clampBlocksToCheck.push([blk, 0]);
                blocks.clampBlocksToCheck.push([blk, 1]);
            } else {
                blocks.clampBlocksToCheck.push([blk, 0]);
            }

            blk = blocks.insideExpandableBlock(blk);
        }
        blocks.isBlockMoving = false;
        blocks.adjustExpandableClampBlock();
        blocks.activity.refreshCanvas();
        if (move) {
            move.to = blocks.dockOf(myBlock);
            if (move.to.parent === null) {
                // An incompatible dock may have bounced the block away.
                move.newX = myBlock.container.x;
                move.newY = myBlock.container.y;
            }
            if (move.argClampBefore) {
                move.argClampAfter = blocks._snapshotArgSlots(move.argClampBefore.blk, thisBlock);
            }
            const sameDock = move.to.parent === move.from.parent && move.to.slot === move.from.slot;
            if (move.oldX !== move.newX || move.oldY !== move.newY || !sameDock) {
                blocks.actionHistory.push(move);
                blocks.redoActionHistory = [];
            }
        }

        if (blocks.activity.turtles.running()) {
            blocks.activity.logo.doStopTurtles();
            const stopBtn = document.getElementById("stop");
            if (stopBtn) stopBtn.style.color = "white";
        }
    }
}

/**
 * Creates a BlockDragController and attaches it, plus delegation stubs,
 * to the blocks manager so external callers continue to work unchanged.
 * @param {object} blocks - The Blocks instance.
 * @returns {BlockDragController}
 */
const setupBlockDragController = blocks => {
    const controller = new BlockDragController(blocks);
    blocks.blockDragController = controller;

    blocks.blockMoved = (...args) => controller.blockMoved(...args);
    blocks.findDragGroup = (...args) => controller.findDragGroup(...args);
    blocks.cacheDragGroup = (...args) => controller.cacheDragGroup(...args);
    blocks.clearCachedDragGroup = (...args) => controller.clearCachedDragGroup(...args);
    blocks.syncDragGroupSpatialGrid = (...args) => controller.syncDragGroupSpatialGrid(...args);
    blocks.moveBlockRelative = (...args) => controller.moveBlockRelative(...args);
    blocks.moveBlockRelativeBatched = (...args) => controller.moveBlockRelativeBatched(...args);
    blocks.moveStackRelative = (...args) => controller.moveStackRelative(...args);
    blocks.findDockCandidate = (...args) => controller.findDockCandidate(...args);
    blocks.findKeyboardDropTargets = (...args) => controller.findKeyboardDropTargets(...args);
    blocks.dropBlockAtTarget = (...args) => controller.dropBlockAtTarget(...args);
    blocks.isSilenceProtected = (...args) => controller.isSilenceProtected(...args);
    blocks.countBlocksBelow = (...args) => controller.countBlocksBelow(...args);

    return controller;
};

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define([], function () {
        return { setupBlockDragController, BlockDragController };
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupBlockDragController, BlockDragController };
}

if (typeof window !== "undefined") {
    window.setupBlockDragController = setupBlockDragController;
    window.BlockDragController = BlockDragController;
}
