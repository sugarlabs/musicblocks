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

/* global hideDOMLabel, changeImage, GOHOMEBUTTON, GOHOMEFADEDBUTTON, STANDARDBLOCKHEIGHT,
   RESPONSIVE_BREAKPOINT_TABLET, RESPONSIVE_BREAKPOINT_MOBILE */

/* exported setupWorkspaceLayoutController, WorkspaceLayoutController */

class WorkspaceLayoutController {
    /**
     * @param {object} activity - The Activity instance.
     */
    constructor(activity) {
        this.activity = activity;

        // Flag to track number of clicks and for alternate mode switching while clicking
        this._isFirstHomeClick = true;

        this._previousCanvasWidth = undefined;
        this._resizeSession = null;
        this._homeIndicatorState = { left: false, right: false, above: false, below: false };
    }

    /**
     * Recenters blocks by updating their position on the screen.
     *
     * This function triggers the `_findBlocks` method, which recalculates
     * the positions of blocks. If the 'helpfulWheelDiv' element is visible,
     * it is hidden, and the `__tick` method is called to update the activity state.
     */
    findBlocks() {
        const activity = this.activity;
        this._findBlocks();
        if (activity.closeHelpfulWheel()) {
            activity.__tick();
        }
    }

    /**
     * Ensures blocks stay within canvas boundaries when resized.
     * Ensures that music blocks are responsive to horizontal resizing.
     * Ensures that overall integrity of blocks isn't hampered with.
     */
    repositionBlocks() {
        const activity = this.activity;
        const canvasWidth = window.innerWidth;

        const isNarrowing =
            this._previousCanvasWidth !== undefined && canvasWidth < this._previousCanvasWidth;

        const processedBlocks = new Set();
        const movedBlockIds = new Set();
        /**
         * Moves a block by an X delta and records it for spatial-index refresh.
         * @param {number|string} blockId - Index of the block to move
         * @param {number} deltaX - Horizontal distance to move the block
         * @returns {void}
         */
        const moveBlockDeltaX = (blockId, deltaX) => {
            if (deltaX === 0) return;
            activity.blocks.blockList[blockId].container.x += deltaX;
            movedBlockIds.add(blockId);
        };

        //Array for storing individual dragGroups (the chunks of code linked together which are not connected)
        const dragGroups = [];

        // Identifying individual dragGroups.
        // Process root blocks first so connected stacks are handled as one group.
        const blockEntries = Object.entries(activity.blocks.blockList);

        const processDragGroup = key => {
            const index = Number.isNaN(Number(key)) ? key : Number(key);

            if (processedBlocks.has(index)) {
                return;
            }

            activity.blocks.findDragGroup(index);

            if (activity.blocks.dragGroup.length > 0) {
                dragGroups.push([...activity.blocks.dragGroup]);
                activity.blocks.dragGroup.forEach(id => processedBlocks.add(id));
            }
        };

        // First process root blocks so their complete descendant groups are captured.
        blockEntries.forEach(([key, block]) => {
            if (!block || block.connections?.[0] !== null) {
                return;
            }

            processDragGroup(key);
        });

        // Process anything left over as a fallback for standalone/orphaned blocks.
        blockEntries.forEach(([key, block]) => {
            if (!block) {
                return;
            }

            processDragGroup(key);
        });
        // Capture the workspace layout once when a narrowing resize begins.
        // These positions remain unchanged until the window returns to its
        // original width.
        if (isNarrowing && !this._resizeSession) {
            const positions = new Map();

            dragGroups.forEach(group => {
                const referenceBlock = activity.blocks.blockList[group[0]];
                const { left } = this._getGroupVisibleBounds(group, referenceBlock);

                positions.set(group[0], left);
            });

            this._resizeSession = {
                startWidth: this._previousCanvasWidth,
                positions
            };
        }

        // Repositioning of dragGroups according to horizontal resizing
        dragGroups.forEach(group => {
            const referenceBlock = activity.blocks.blockList[group[0]];

            // Store initial positions
            if (!referenceBlock.initialPosition) {
                referenceBlock.initialPosition = {
                    x: referenceBlock.container.x,
                    y: referenceBlock.container.y
                };
            }

            if (
                canvasWidth < RESPONSIVE_BREAKPOINT_TABLET &&
                !referenceBlock.beforeMobilePosition
            ) {
                referenceBlock.beforeMobilePosition = {
                    x: referenceBlock.container.x,
                    y: referenceBlock.container.y
                };
            }

            if (
                canvasWidth >= RESPONSIVE_BREAKPOINT_TABLET &&
                referenceBlock.beforeMobilePosition
            ) {
                const dx = referenceBlock.beforeMobilePosition.x - referenceBlock.container.x;

                group.forEach(blockId => {
                    moveBlockDeltaX(blockId, dx);
                });
                referenceBlock.beforeMobilePosition = null; // Clear stored position
                //this prevents old groups from affecting new calculations.
            }

            if (canvasWidth < RESPONSIVE_BREAKPOINT_MOBILE && !referenceBlock.before600pxPosition) {
                referenceBlock.before600pxPosition = {
                    x: referenceBlock.container.x,
                    y: referenceBlock.container.y
                };
            }

            if (canvasWidth >= RESPONSIVE_BREAKPOINT_MOBILE && referenceBlock.before600pxPosition) {
                const dx = referenceBlock.before600pxPosition.x - referenceBlock.container.x;

                group.forEach(blockId => {
                    moveBlockDeltaX(blockId, dx);
                });
                referenceBlock.before600pxPosition = null;
            }

            // Keep groups inside the right boundary and restore them toward
            // their pre-resize positions whenever space becomes available.
            let { left: currentLeftmostX, right: currentRightmostX } = this._getGroupVisibleBounds(
                group,
                referenceBlock
            );

            const groupWidth = currentRightmostX - currentLeftmostX;
            const savedLeft = this._resizeSession?.positions.get(group[0]);

            if (!isNarrowing && savedLeft !== undefined) {
                const maxAllowedLeft = canvasWidth - groupWidth - 10;
                const targetLeft = Math.min(savedLeft, maxAllowedLeft);

                if (targetLeft > currentLeftmostX) {
                    const shiftX = targetLeft - currentLeftmostX;

                    group.forEach(blockId => {
                        moveBlockDeltaX(blockId, shiftX);
                    });

                    currentLeftmostX += shiftX;
                    currentRightmostX += shiftX;
                }
            }

            if (!isNarrowing && currentRightmostX > canvasWidth) {
                const shiftX = canvasWidth - currentRightmostX - 10;

                group.forEach(blockId => {
                    moveBlockDeltaX(blockId, shiftX);
                });
            }

            // Ensures that blocks do not go hide behind the search for blocks div
            const { left: leftmostX } = this._getGroupVisibleBounds(group, referenceBlock);
            if (leftmostX < 0) {
                const shiftX = 100 - leftmostX;

                group.forEach(blockId => {
                    moveBlockDeltaX(blockId, shiftX);
                });
            }
        });
        if (isNarrowing) {
            // Compress horizontally aligned groups into the available gaps
            // before allowing them to overlap.
            const GROUP_GAP = 20;
            const LEFT_PADDING = 180;

            const groupLayouts = dragGroups
                .map(group => {
                    const referenceBlock = activity.blocks.blockList[group[0]];
                    const { left, right } = this._getGroupVisibleBounds(group, referenceBlock);
                    const anchorBounds = this._getVisibleBlockBounds(referenceBlock);

                    return {
                        group,
                        left,
                        right,
                        anchorLeft: anchorBounds.left,
                        anchorRight: anchorBounds.right,
                        anchorY: anchorBounds.top
                    };
                })

                .sort((a, b) => {
                    const aOriginal = this._resizeSession?.positions.get(a.group[0]) ?? a.left;

                    const bOriginal = this._resizeSession?.positions.get(b.group[0]) ?? b.left;

                    return aOriginal - bOriginal;
                });

            const moveGroup = (layout, amount) => {
                if (amount === 0) {
                    return;
                }

                layout.group.forEach(blockId => {
                    moveBlockDeltaX(blockId, amount);
                });

                layout.left += amount;
                layout.right += amount;
                layout.anchorLeft += amount;
                layout.anchorRight += amount;
            };

            const verticallyOverlaps = (a, b) =>
                Math.abs(a.anchorY - b.anchorY) <= STANDARDBLOCKHEIGHT * 4;

            const findPreviousOverlappingIndex = index => {
                const current = groupLayouts[index];

                for (let i = index - 1; i >= 0; i--) {
                    if (verticallyOverlaps(current, groupLayouts[i])) {
                        return i;
                    }
                }

                return -1;
            };

            // Compact horizontal groups first, then stack them from right to left.
            const RIGHT_PADDING = 10;

            const moveChainSuffix = (chain, startIndex, amount) => {
                if (amount === 0) {
                    return;
                }

                for (let i = startIndex; i < chain.length; i++) {
                    moveGroup(groupLayouts[chain[i]], amount);
                }
            };

            const processedLayoutIndexes = new Set();

            for (let endIndex = groupLayouts.length - 1; endIndex >= 0; endIndex--) {
                if (processedLayoutIndexes.has(endIndex)) {
                    continue;
                }

                const chain = [endIndex];
                processedLayoutIndexes.add(endIndex);

                let cursor = endIndex;

                while (true) {
                    const previousIndex = findPreviousOverlappingIndex(cursor);

                    if (previousIndex < 0 || processedLayoutIndexes.has(previousIndex)) {
                        break;
                    }

                    chain.unshift(previousIndex);
                    processedLayoutIndexes.add(previousIndex);
                    cursor = previousIndex;
                }

                const rightmostLayout = groupLayouts[chain[chain.length - 1]];
                const rightLimit = canvasWidth - RIGHT_PADDING;

                let remainingPressure = Math.max(0, rightmostLayout.right - rightLimit);

                if (remainingPressure <= 0) {
                    continue;
                }

                // Phase 1: consume all available gaps without overlap.
                let clusterStart = chain.length - 1;

                while (remainingPressure > 0) {
                    if (clusterStart === 0) {
                        const leftmostLayout = groupLayouts[chain[0]];

                        const availableLeftSpace = Math.max(0, leftmostLayout.left - LEFT_PADDING);

                        const movement = Math.min(remainingPressure, availableLeftSpace);

                        moveChainSuffix(chain, 0, -movement);
                        remainingPressure -= movement;
                        break;
                    }

                    const currentLayout = groupLayouts[chain[clusterStart]];
                    const previousLayout = groupLayouts[chain[clusterStart - 1]];

                    const availableGap = Math.max(
                        0,
                        currentLayout.left - previousLayout.right - GROUP_GAP
                    );

                    if (availableGap > 0) {
                        const movement = Math.min(remainingPressure, availableGap);

                        moveChainSuffix(chain, clusterStart, -movement);
                        remainingPressure -= movement;

                        if (remainingPressure <= 0) {
                            break;
                        }
                    }

                    clusterStart--;
                }

                // Phase 2: only after all free space is exhausted, stack right to left.
                let stackStart = chain.length - 1;

                while (remainingPressure > 0 && stackStart > 0) {
                    const currentLayout = groupLayouts[chain[stackStart]];
                    const previousLayout = groupLayouts[chain[stackStart - 1]];

                    const availableOverlap = Math.max(0, currentLayout.left - previousLayout.left);

                    if (availableOverlap <= 0) {
                        stackStart--;
                        continue;
                    }

                    const movement = Math.min(remainingPressure, availableOverlap);

                    moveChainSuffix(chain, stackStart, -movement);
                    remainingPressure -= movement;

                    if (movement >= availableOverlap) {
                        stackStart--;
                    } else {
                        break;
                    }
                }
            }
        }

        const LEFT_BOUNDARY = 100;

        dragGroups.forEach(group => {
            const referenceBlock = activity.blocks.blockList[group[0]];
            const { left: leftmostX } = this._getGroupVisibleBounds(group, referenceBlock);

            if (leftmostX < LEFT_BOUNDARY) {
                const shiftX = LEFT_BOUNDARY - leftmostX;

                group.forEach(blockId => {
                    moveBlockDeltaX(blockId, shiftX);
                });
            }
        });

        // Once the window reaches its original width again, restore every
        // group exactly to its pre-resize horizontal position.
        if (this._resizeSession && canvasWidth >= this._resizeSession.startWidth) {
            dragGroups.forEach(group => {
                const savedLeft = this._resizeSession.positions.get(group[0]);

                if (savedLeft === undefined) {
                    return;
                }

                const referenceBlock = activity.blocks.blockList[group[0]];
                const { left: currentLeft } = this._getGroupVisibleBounds(group, referenceBlock);

                const shiftX = savedLeft - currentLeft;

                group.forEach(blockId => {
                    moveBlockDeltaX(blockId, shiftX);
                });
            });

            this._resizeSession = null;
        }

        this._previousCanvasWidth = canvasWidth;

        movedBlockIds.forEach(blockId => activity.blocks._updateSpatialGrid(blockId));
        activity.blocks._updateViewportCulling();
        activity.refreshCanvas();
    }

    /**
     * Window resize handler: keeps blocks responsive to horizontal resizing.
     */
    _handleRepositionBlocksOnResize() {
        this.repositionBlocks();
    }

    /**
     * Returns the visible bounding box of a block, honoring collapsed artwork bounds when present.
     * @param {object} block - The Block instance.
     * @returns {{ left: number, top: number, right: number, bottom: number }}
     */
    _getVisibleBlockBounds(block) {
        const blocks = this.activity.blocks;
        if (typeof blocks._getHomeIndicatorBounds === "function") {
            return blocks._getHomeIndicatorBounds(block);
        }

        const containerScaleX = Math.abs(block.container.scaleX || 1);
        const containerScaleY = Math.abs(block.container.scaleY || 1);
        const bitmap = block.collapsed && block.collapseBlockBitmap;
        const bitmapBounds =
            bitmap && typeof bitmap.getBounds === "function" ? bitmap.getBounds() : null;
        if (bitmapBounds && bitmapBounds.width && bitmapBounds.height) {
            const bitmapScaleX = Math.abs(bitmap.scaleX || bitmap.scale || 1);
            const bitmapScaleY = Math.abs(bitmap.scaleY || bitmap.scale || 1);
            const left =
                block.container.x +
                (bitmap.x || 0) * containerScaleX +
                (bitmapBounds.x || 0) * containerScaleX * bitmapScaleX;
            const top =
                block.container.y +
                (bitmap.y || 0) * containerScaleY +
                (bitmapBounds.y || 0) * containerScaleY * bitmapScaleY;
            return {
                left,
                top,
                right: left + bitmapBounds.width * containerScaleX * bitmapScaleX,
                bottom: top + bitmapBounds.height * containerScaleY * bitmapScaleY
            };
        }

        return {
            left: block.container.x,
            top: block.container.y,
            right: block.container.x + (block.width || 0) * containerScaleX,
            bottom: block.container.y + (block.height || 0) * containerScaleY
        };
    }

    /**
     * Computes the visible bounding box across non-collapsed members of a drag group.
     * @param {Array<number|string>} groupIds - Block indices in the drag group.
     * @param {object} fallbackBlock - Root or reference block used if all members are hidden.
     * @returns {{ left: number, right: number, top: number, bottom: number }}
     */
    _getGroupVisibleBounds(groupIds, fallbackBlock) {
        const blocks = this.activity.blocks;
        const fallbackBounds = this._getVisibleBlockBounds(fallbackBlock);
        let minLeft = fallbackBounds.left;
        let maxRight = fallbackBounds.right;
        let minTop = fallbackBounds.top;
        let maxBottom = fallbackBounds.bottom;

        for (let i = 0; i < groupIds.length; i++) {
            const member = blocks.blockList[groupIds[i]];
            if (!member || !member.container || member.inCollapsed) {
                continue;
            }
            const bounds = this._getVisibleBlockBounds(member);
            minLeft = Math.min(minLeft, bounds.left);
            maxRight = Math.max(maxRight, bounds.right);
            minTop = Math.min(minTop, bounds.top);
            maxBottom = Math.max(maxBottom, bounds.bottom);
        }

        return {
            left: minLeft,
            right: maxRight,
            top: minTop,
            bottom: maxBottom
        };
    }

    /**
     * Computes the visible bounding extent of a root block and its connected drag group.
     * @param {number|string} rootBlockId - Index of the root block.
     * @returns {{ groupIds: Array<number|string>, leftOffset: number, topOffset: number, rightExtent: number, height: number }}
     */
    _getGroupMetrics(rootBlockId) {
        const blocks = this.activity.blocks;
        const rootBlock = blocks.blockList[rootBlockId];
        blocks.findDragGroup(rootBlockId);
        const groupIds =
            Array.isArray(blocks.dragGroup) && blocks.dragGroup.length > 0
                ? [...blocks.dragGroup]
                : [rootBlockId];

        const bounds = this._getGroupVisibleBounds(groupIds, rootBlock);

        return {
            groupIds,
            leftOffset: Math.max(0, rootBlock.container.x - bounds.left),
            topOffset: Math.max(0, rootBlock.container.y - bounds.top),
            rightExtent: Math.max(0, bounds.right - rootBlock.container.x),
            height: Math.max(0, bounds.bottom - bounds.top)
        };
    }

    /**
     * Moves a root block and its drag group to target coordinates and clears stale resize state.
     * @param {number|string} rootBlockId - Index of the root block.
     * @param {Array<number|string>} groupIds - Block indices in the drag group.
     * @param {number} targetX - Destination X coordinate for the root block.
     * @param {number} targetY - Destination Y coordinate for the root block.
     * @returns {void}
     */
    _moveGroupTo(rootBlockId, groupIds, targetX, targetY) {
        const blocks = this.activity.blocks;
        const rootBlock = blocks.blockList[rootBlockId];
        const dx = targetX - rootBlock.container.x;
        const dy = targetY - rootBlock.container.y;

        blocks.moveBlockRelative(rootBlockId, dx, dy);
        for (let i = 0; i < groupIds.length; i++) {
            const memberId = groupIds[i];
            if (String(memberId) !== String(rootBlockId)) {
                blocks.moveBlockRelative(memberId, dx, dy);
            }
        }

        // Home establishes a fresh baseline so subsequent resizes do not restore pre-Home X.
        rootBlock.beforeMobilePosition = null;
        rootBlock.before600pxPosition = null;
        rootBlock.initialPosition = { x: targetX, y: targetY };
    }

    /**
     * Clamps a desired root X coordinate so the entire drag group fits within horizontal bounds.
     * @param {number} desiredX - Preferred root X coordinate.
     * @param {{ leftOffset: number, rightExtent: number }} metrics - Group extent relative to root.
     * @param {number} minLeft - Minimum allowed left edge for the group.
     * @param {number} maxRight - Maximum allowed right edge for the group.
     * @returns {number}
     */
    _clampGroupX(desiredX, metrics, minLeft, maxRight) {
        const lowerBound = minLeft + metrics.leftOffset;
        const upperBound = Math.max(lowerBound, maxRight - metrics.rightExtent);
        return Math.max(lowerBound, Math.min(desiredX, upperBound));
    }

    /**
     * Finds and organizes blocks within the workspace.
     * Blocks are positioned based on their connections and availability within the canvas area.
     * This method is part of the internal mechanism to ensure that blocks are displayed correctly and efficiently.
     */
    _findBlocks() {
        const activity = this.activity;

        // Ensure visibility of blocks
        if (!activity.blocks.visible) {
            activity._changeBlockVisibility();
        }

        // Reset active block and hide DOM label
        activity.blocks.activeBlock = null;
        hideDOMLabel();

        // Show blocks and set initial container position
        activity.blocks.showBlocks();
        activity.blocksContainer.x = 0;
        activity.blocksContainer.y = 0;

        // Clear any active narrowing session so future resizes use this Home layout.
        this._resizeSession = null;
        this._previousCanvasWidth = window.innerWidth;

        const scale = activity.turtleBlocksScale || 1;
        const viewportWidth = (activity.canvas?.width || window.innerWidth) / scale;
        const RIGHT_PADDING = 10;
        const LEFT_BOUNDARY = 100;
        const toppos =
            activity.auxToolbar.style.display === "block" ? 90 + activity.toolbarHeight : 90;

        const rootEntries = [];
        for (const blk of Object.keys(activity.blocks.blockList)) {
            const myBlock = activity.blocks.blockList[blk];
            if (myBlock && !myBlock.trash && myBlock.connections[0] === null) {
                rootEntries.push([blk, myBlock]);
            }
        }

        if (this._isFirstHomeClick) {
            // First clicked logic: arrange blocks in wrapped rows inside the visible viewport.
            const rowStartX = Math.floor(viewportWidth / 4);
            const minLeft = Math.min(LEFT_BOUNDARY, rowStartX);
            const rightLimit = Math.max(minLeft + 1, viewportWidth - RIGHT_PADDING);
            const groupGap = Math.floor(20 * scale);

            activity.palettes.updatePalettes();
            let rowLeft = rowStartX;
            let y = Math.floor(toppos * scale);
            let even = true;
            let placedInRow = false;
            let rowMaxHeight = 0;

            const orderedRoots = [
                ...rootEntries.filter(([, block]) => block.name === "start"),
                ...rootEntries.filter(([, block]) => block.name !== "start")
            ];

            // Defer checkBounds during bulk block moves to avoid O(N²)
            // overhead: each moveBlockRelative call triggers checkBounds()
            // which scans all blocks, so N moves × N blocks = O(N²).
            activity.blocks._beginDeferCheckBounds();

            for (const [blk] of orderedRoots) {
                const metrics = this._getGroupMetrics(blk);
                let desiredX = rowLeft + metrics.leftOffset;
                if (placedInRow && desiredX + metrics.rightExtent > rightLimit) {
                    even = !even;
                    rowLeft = even ? rowStartX : Math.floor(rowStartX + STANDARDBLOCKHEIGHT);
                    y += Math.max(STANDARDBLOCKHEIGHT, rowMaxHeight);
                    rowMaxHeight = 0;
                    placedInRow = false;
                    desiredX = rowLeft + metrics.leftOffset;
                }

                const targetX = this._clampGroupX(desiredX, metrics, minLeft, rightLimit);
                this._moveGroupTo(blk, metrics.groupIds, targetX, y + metrics.topOffset);

                rowMaxHeight = Math.max(rowMaxHeight, metrics.height);
                placedInRow = true;
                rowLeft = targetX + metrics.rightExtent + groupGap;
            }

            activity.blocks._endDeferCheckBounds();
        } else {
            // Second click logic: arrange blocks in columns within the visible viewport.
            const minLeft = Math.min(LEFT_BOUNDARY, Math.floor(viewportWidth / 4));
            const rightLimit = Math.max(minLeft + 1, viewportWidth - RIGHT_PADDING);
            const usableWidth = Math.max(1, rightLimit - minLeft);
            const minColumnWidth = 320;
            const columnGap = Math.floor(20 * scale);
            const groupItems = rootEntries.map(([blk]) => ({
                blk,
                metrics: this._getGroupMetrics(blk)
            }));
            const maxGroupWidth = groupItems.reduce(
                (max, item) => Math.max(max, item.metrics.leftOffset + item.metrics.rightExtent),
                0
            );
            const slotWidth = Math.max(minColumnWidth, maxGroupWidth + columnGap);
            const numColumns =
                viewportWidth <= minColumnWidth
                    ? 1
                    : Math.max(1, Math.floor((usableWidth + columnGap) / slotWidth));
            const columnWidth = usableWidth / numColumns;

            const initialY = Math.floor(toppos * scale);
            const verticalSpacing = Math.floor(20 * scale * 1.2);

            const columnXPositions = Array.from({ length: numColumns }, (_, i) =>
                Math.floor(minLeft + i * columnWidth)
            );
            const columnYPositions = Array(numColumns).fill(initialY);

            // Defer checkBounds during bulk block moves (see first-click path).
            activity.blocks._beginDeferCheckBounds();

            for (const { blk, metrics } of groupItems) {
                let minYIndex = 0;
                for (let i = 1; i < numColumns; i++) {
                    if (columnYPositions[i] < columnYPositions[minYIndex]) {
                        minYIndex = i;
                    }
                }

                const desiredX = columnXPositions[minYIndex] + metrics.leftOffset;
                const targetX = this._clampGroupX(desiredX, metrics, minLeft, rightLimit);
                this._moveGroupTo(
                    blk,
                    metrics.groupIds,
                    targetX,
                    columnYPositions[minYIndex] + metrics.topOffset
                );
                columnYPositions[minYIndex] += metrics.height + verticalSpacing;
            }

            activity.blocks._endDeferCheckBounds();
        }

        // Reset go-home button
        this.setHomeContainers(false);
        activity.boundary.hide();

        // Return mice to the center of the screen.
        // Reset turtles' positions to center of the screen
        for (let turtle = 0; turtle < activity.turtles.getTurtleCount(); turtle++) {
            const requiredTurtle = activity.turtles.getTurtle(turtle);
            const savedPenState = requiredTurtle.painter.penState;
            requiredTurtle.painter.penState = false;
            requiredTurtle.painter.doSetXY(0, 0);
            requiredTurtle.painter.doSetHeading(0);
            requiredTurtle.painter.penState = savedPenState;
        }
        // Alternate mode switching on clicking Home button
        this._isFirstHomeClick = !this._isFirstHomeClick;
    }

    /**
     * Toggles the visibility of the home button container.
     *
     * Depending on the state provided, this method will either hide or show the home button container.
     * If the home button container is not initialized, the function will exit early.
     *
     * @param {boolean} homeState - If true, shows the container; if false, hides it.
     */
    setHomeContainers(homeState) {
        const activity = this.activity;
        if (activity.homeButtonContainer === null || activity.homeButtonContainer === undefined) {
            return;
        }

        if (homeState) {
            changeImage(activity.homeButtonContainer.children[0], GOHOMEFADEDBUTTON, GOHOMEBUTTON);
        } else {
            changeImage(activity.homeButtonContainer.children[0], GOHOMEBUTTON, GOHOMEFADEDBUTTON);
        }
    }

    /**
     * Updates the directional markers shown around the Home button.
     * @param {{left: boolean, right: boolean, above: boolean, below: boolean}} directions
     * @returns {void}
     */
    setHomeIndicators(directions = {}) {
        const indicatorState = {
            left: Boolean(directions.left),
            right: Boolean(directions.right),
            above: Boolean(directions.above),
            below: Boolean(directions.below)
        };
        this._homeIndicatorState = indicatorState;
        const container = this.activity.homeButtonContainer;
        if (
            !container ||
            typeof container.appendChild !== "function" ||
            typeof container.querySelector !== "function"
        ) {
            return;
        }

        const positions = {
            left: "left: -4px; top: 50%; transform: translateY(-50%);",
            right: "right: -4px; top: 50%; transform: translateY(-50%);",
            above: "left: 50%; top: -4px; transform: translateX(-50%);",
            below: "left: 50%; bottom: -4px; transform: translateX(-50%);"
        };
        container.style.overflow = "visible";

        for (const direction of Object.keys(positions)) {
            let indicator = container.querySelector(`[data-home-indicator="${direction}"]`);
            if (!indicator) {
                indicator = document.createElement("span");
                indicator.setAttribute("data-home-indicator", direction);
                indicator.setAttribute("aria-hidden", "true");
                indicator.style.cssText =
                    "position: absolute; width: 7px; height: 7px; border-radius: 50%; " +
                    "background-color: #f00; pointer-events: none; z-index: 1; " +
                    positions[direction];
                container.appendChild(indicator);
            }

            indicator.hidden = !directions[direction];
            indicator.style.display = directions[direction] ? "block" : "none";
        }
    }

    /**
     * Reapplies the last directional state after the Home button is recreated.
     * @returns {void}
     */
    refreshHomeIndicators() {
        this.setHomeIndicators(
            this._homeIndicatorState || {
                left: false,
                right: false,
                above: false,
                below: false
            }
        );
    }
}

/**
 * Creates a WorkspaceLayoutController and attaches it, plus delegation stubs,
 * to the activity so external callers continue to work unchanged.
 * @param {object} activity - The Activity instance.
 */
const setupWorkspaceLayoutController = activity => {
    const controller = new WorkspaceLayoutController(activity);
    activity.workspaceLayoutController = controller;

    activity.findBlocks = controller.findBlocks.bind(controller);
    activity.setHomeContainers = controller.setHomeContainers.bind(controller);
    activity.repositionBlocks = controller.repositionBlocks.bind(controller);
    activity._handleRepositionBlocksOnResize =
        controller._handleRepositionBlocksOnResize.bind(controller);

    return controller;
};

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.setupWorkspaceLayoutController = setupWorkspaceLayoutController;
        return { setupWorkspaceLayoutController, WorkspaceLayoutController };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { setupWorkspaceLayoutController, WorkspaceLayoutController };
}
