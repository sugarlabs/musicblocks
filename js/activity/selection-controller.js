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

/* global _ */

/* exported setupSelectionController, SelectionController */

class SelectionController {
    /**
     * @param {object} activity - The Activity instance.
     */
    constructor(activity) {
        this.activity = activity;

        // Flag to indicate whether the user is performing a 2D drag operation.
        this._isDragging = false;

        // Flag to indicate whether user is selecting
        this._isSelecting = false;

        // Flag to indicate the selection mode is on
        this.selectionModeOn = false;

        this.selectedBlocks = [];
        this.dragArea = {};
        this.startX = 0;
        this.startY = 0;
        this.currentX = 0;
        this.currentY = 0;

        this._hasMouseMoved = false;

        this.selectionArea = null;
        this.dragRect = null;
        this.blockRect = null;

        // rAF guard for throttling drag-select mousemove
        this._dragSelectRafPending = false;
    }

    // -------------------------------------------------------------------------
    // Accessors — exposed for activity.js call sites (render loop, click
    // handler) that need to read/write this state directly.
    // -------------------------------------------------------------------------

    get isDragging() {
        return this._isDragging;
    }

    set isDragging(value) {
        this._isDragging = value;
    }

    get isSelecting() {
        return this._isSelecting;
    }

    set isSelecting(value) {
        this._isSelecting = value;
    }

    get hasMouseMoved() {
        return this._hasMouseMoved;
    }

    set hasMouseMoved(value) {
        this._hasMouseMoved = value;
    }

    // Setup mouse events to start the drag

    setupMouseEvents() {
        const activity = this.activity;
        activity.addEventListener(
            document,
            "mousedown",
            event => {
                if (!this.isSelecting) return;
                activity.moving = false;
                // event.preventDefault();
                // event.stopPropagation();
                if (event.target.id === "myCanvas") {
                    this._createDrag(event);
                }
            },
            false
        );
    }

    // create functionality of 2D drag to select blocks in bulk

    _create2Ddrag() {
        const activity = this.activity;

        this.dragArea = {};
        this.selectedBlocks = [];
        this.startX = 0;
        this.startY = 0;
        this.currentX = 0;
        this.currentY = 0;
        this.hasMouseMoved = false;
        // rAF guard for throttling drag-select mousemove
        this._dragSelectRafPending = false;
        if (this.selectionArea && this.selectionArea.parentNode) {
            this.selectionArea.parentNode.removeChild(this.selectionArea);
        }
        this.selectionArea = document.createElement("div");
        document.body.appendChild(this.selectionArea);

        this.setupMouseEvents();

        let pendingSelectionUpdate = null;

        activity.addEventListener(document, "mousemove", event => {
            this.hasMouseMoved = true;
            if (this.isDragging && this.isSelecting) {
                this.currentX = event.clientX;
                this.currentY = event.clientY;
                // Throttle drag-select to one update per animation frame
                if (
                    !this._dragSelectRafPending &&
                    !activity.blocks.isBlockMoving &&
                    !activity.turtles.running()
                ) {
                    this._dragSelectRafPending = true;
                    const updateSelection = () => {
                        if (pendingSelectionUpdate !== updateSelection) return;
                        pendingSelectionUpdate = null;
                        this._dragSelectRafPending = false;
                        if (!this.isDragging || !this.isSelecting) return;
                        this.setSelectionMode(true);
                        this.drawSelectionArea();
                        this.selectedBlocks = this.selectBlocksInDragArea();

                        this.unhighlightSelectedBlocks(true, true);
                        activity.blocks.setSelectedBlocks(this.selectedBlocks);
                    };
                    pendingSelectionUpdate = updateSelection;
                    requestAnimationFrame(() => updateSelection());
                }
            }
        });

        activity.addEventListener(document, "mouseup", () => {
            // event.preventDefault();
            if (!this.isSelecting) return;

            // Apply the last pending selection before clearing the drag coordinates.
            if (this.isDragging) {
                if (pendingSelectionUpdate) {
                    pendingSelectionUpdate();
                }

                if (this.selectedBlocks.length > 0 && !this.selectionModeOn) {
                    const selectedBlocks = this.selectedBlocks;
                    this.setSelectionMode(true);
                    this.selectedBlocks = selectedBlocks;
                }
            }

            pendingSelectionUpdate = null;
            this._dragSelectRafPending = false;

            this.isDragging = false;
            this.selectionArea.style.display = "none";
            this.startX = 0;
            this.startY = 0;
            this.currentX = 0;
            this.currentY = 0;
            setTimeout(() => {
                this.hasMouseMoved = false;
            }, 100);
        });
    }

    // Set starting points of the drag

    _createDrag(event) {
        this.isDragging = true;
        this.startX = event.clientX;
        this.startY = event.clientY;
    }

    // Draw the area that has been dragged

    drawSelectionArea() {
        const x = Math.min(this.startX, this.currentX);
        const y = Math.min(this.startY, this.currentY);
        const width = Math.abs(this.currentX - this.startX);
        const height = Math.abs(this.currentY - this.startY);

        // Batch all CSS writes into a single cssText assignment
        // to avoid multiple forced style recalculations.
        this.selectionArea.style.cssText =
            "display:flex;position:absolute;" +
            "left:" +
            x +
            "px;top:" +
            y +
            "px;" +
            "width:" +
            width +
            "px;height:" +
            height +
            "px;" +
            "z-index:9989;" +
            "background-color:rgba(137,207,240,0.5);" +
            "pointer-events:none;";

        this.dragArea = { x, y, width, height };
    }

    // Check if the block is overlapping the dragged area.

    rectanglesOverlap(rect1, rect2) {
        return (
            rect1.x + rect1.width > rect2.x &&
            rect1.x < rect2.x + rect2.width &&
            rect1.y + rect1.height > rect2.y &&
            rect1.y < rect2.y + rect2.height
        );
    }

    // Select the blocks that overlap the dragged area.

    selectBlocksInDragArea() {
        const activity = this.activity;
        const selectedBlocks = [];
        this.dragRect = this.dragArea;

        activity.blocks.blockList.forEach(block => {
            if (!block) return;

            this.blockRect = {
                // Disabling horizontal scrolling keeps the workspace's existing offset.
                x: block.container.x + activity.blocksContainer.x,
                y: block.container.y + activity.blocksContainer.y,
                height: block.height,
                width: block.width
            };

            if (this.rectanglesOverlap(this.blockRect, this.dragRect)) {
                selectedBlocks.push(block);
            }
        });
        return selectedBlocks;
    }

    // Unhighlight the selected blocks

    unhighlightSelectedBlocks(unhighlight, selectionModeOn) {
        const activity = this.activity;
        const blockIndexMap = new Map();
        for (const [index, block] of activity.blocks.blockList.entries()) {
            if (block) {
                blockIndexMap.set(block, index);
            }
        }

        for (let i = 0; i < this.selectedBlocks.length; i++) {
            const blockIndex = blockIndexMap.get(this.selectedBlocks[i]);
            if (blockIndex === undefined) {
                continue;
            }

            if (unhighlight) {
                activity.blocks.unhighlightSelectedBlocks(blockIndex, true);
            } else {
                activity.blocks.highlight(blockIndex, true);
            }
        }

        if (!unhighlight && this.selectedBlocks.length > 0) {
            activity.refreshCanvas();
        }
    }

    // Check if two blocks are the same by identity (reference equality).

    isEqual(obj1, obj2) {
        return obj1 === obj2;
    }

    setSelectionMode(selection) {
        const activity = this.activity;
        if (selection) {
            if (!this.selectionModeOn) {
                if (this.selectedBlocks.length !== 0) {
                    this.selectedBlocks = [];
                    this.selectionModeOn = selection;
                    activity.blocks.setSelection(this.selectionModeOn);
                }
            }
        } else {
            this.selectedBlocks = [];
            this.selectionModeOn = selection;
            activity.blocks.setSelection(this.selectionModeOn);
        }
    }

    // deselect the selected blocks

    deselectSelectedBlocks() {
        this.unhighlightSelectedBlocks(false);
        this.setSelectionMode(false);
    }

    /**
     * Finds the blocks to act on so that each stack is handled once. Deleting or
     * copying a block already includes everything attached below it.
     * @param {Object[]} blocks - The selected blocks.
     * @returns {Object[]} The blocks with no ancestor in the list, without trashed blocks.
     */
    _selectionRoots(blocks) {
        const blockList = this.activity.blocks.blockList;
        const candidates = blocks.filter(block => !block.trash);
        const indices = new Set(candidates.map(block => block.blockIndex));
        return candidates.filter(block => {
            const visited = new Set([block.blockIndex]);
            let parent = block.connections[0];
            while (parent !== null && parent !== undefined && !visited.has(parent)) {
                if (indices.has(parent)) return false;
                visited.add(parent);
                parent = blockList[parent]?.connections[0];
            }
            return true;
        });
    }

    /**
     * Moves the selected stacks to the trash.
     * @returns {void}
     */
    deleteMultipleBlocks() {
        const activity = this.activity;
        if (activity.blocks.selectionModeOn) {
            // Only clamps and blocks that are not inside a stack can be deleted.
            const deletable = activity.blocks.selectedBlocks.filter(
                block => block.isClampBlock() || block.isDisconnected()
            );
            for (const block of this._selectionRoots(deletable)) {
                activity.blocks.sendStackToTrash(block);
            }
            // set selection mode to false
            activity.blocks.setSelectionToActivity(false);
            activity.refreshCanvas();
            activity.closeHelpfulWheel();
        }
    }

    /**
     * Duplicates the selected stacks.
     * @returns {void}
     */
    copyMultipleBlocks() {
        const activity = this.activity;
        if (activity.blocks.selectionModeOn && activity.blocks.selectedBlocks.length) {
            let pasteDx = 0,
                pasteDy = 0;
            const roots = this._selectionRoots(activity.blocks.selectedBlocks);
            for (const block of roots) {
                const idx = block.blockIndex;
                activity.blocks.activeBlock = idx;
                activity.blocks.pasteDx = pasteDx;
                activity.blocks.pasteDy = pasteDy;
                activity.blocks.prepareStackForCopy();
                activity.blocks.pasteStack();
                pasteDx += 21;
                pasteDy += 21;
            }

            this.setSelectionMode(false);
            this.selectedBlocks = [];
            this.unhighlightSelectedBlocks(false, false);
            activity.blocks.setSelectedBlocks(this.selectedBlocks);
            activity.refreshCanvas();
            activity.closeHelpfulWheel();
        }
    }

    /**
     * Selects every block on the workspace that is not in the trash.
     * @returns {void}
     */
    selectAllBlocks() {
        const activity = this.activity;
        const blocks = activity.blocks.blockList.filter(block => block && !block.trash);
        if (blocks.length === 0) {
            activity.closeHelpfulWheel();
            return;
        }

        // Clear the highlight of any earlier selection first.
        if (this.selectionModeOn) this.deselectSelectedBlocks();

        this.selectedBlocks = blocks;
        this.selectionModeOn = true;
        activity.blocks.setSelection(true);
        this.unhighlightSelectedBlocks(true, true);
        activity.blocks.setSelectedBlocks(this.selectedBlocks);
        activity.refreshCanvas();
        activity.closeHelpfulWheel();
    }

    /**
     * Clears the current block selection.
     * @returns {void}
     */
    deselectAllBlocks() {
        const activity = this.activity;
        this.deselectSelectedBlocks();
        activity.blocks.setSelectedBlocks(this.selectedBlocks);
        activity.refreshCanvas();
        activity.closeHelpfulWheel();
    }

    selectMode() {
        const activity = this.activity;
        activity.moving = false;
        this.isSelecting = !this.isSelecting;
        this.isSelecting
            ? activity.textMsg(_("Select is enabled."))
            : activity.textMsg(_("Select is disabled."));
        activity.closeHelpfulWheel();
    }
}

/**
 * Creates a SelectionController and attaches it, plus delegation stubs,
 * to the activity so external callers continue to work unchanged.
 * @param {object} activity - The Activity instance.
 */
const setupSelectionController = activity => {
    const controller = new SelectionController(activity);
    activity.selectionController = controller;

    activity.setupMouseEvents = () => controller.setupMouseEvents();
    activity._create2Ddrag = () => controller._create2Ddrag();
    activity._createDrag = event => controller._createDrag(event);
    activity.drawSelectionArea = () => controller.drawSelectionArea();
    activity.selectBlocksInDragArea = () => controller.selectBlocksInDragArea();
    activity.unhighlightSelectedBlocks = (unhighlight, selectionModeOn) =>
        controller.unhighlightSelectedBlocks(unhighlight, selectionModeOn);
    activity.rectanglesOverlap = (rect1, rect2) => controller.rectanglesOverlap(rect1, rect2);
    activity.isEqual = (obj1, obj2) => controller.isEqual(obj1, obj2);
    activity.setSelectionMode = selection => controller.setSelectionMode(selection);
    activity.deselectSelectedBlocks = () => controller.deselectSelectedBlocks();
    activity.deleteMultipleBlocks = () => controller.deleteMultipleBlocks();
    activity.copyMultipleBlocks = () => controller.copyMultipleBlocks();
    activity.selectAllBlocks = () => controller.selectAllBlocks();
    activity.deselectAllBlocks = () => controller.deselectAllBlocks();
    activity.selectMode = () => controller.selectMode();

    return controller;
};

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.setupSelectionController = setupSelectionController;
        return { setupSelectionController, SelectionController };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { setupSelectionController, SelectionController };
}
