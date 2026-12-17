// Copyright (c) 2025 Music Blocks Contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// This file depends on SuperGif (libgif.js), which is licensed
// under the MIT License. See: https://github.com/buzzfeed/libgif-js
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/**
 * GIF animation manager for Music Blocks.
 *
 * Handles animated GIF playback on the turtle canvas using the
 * SuperGif decoder from libgif.js. This module manages frame timing,
 * rendering, position updates, and cleanup of animation resources.
 */

/* exported GIFAnimator */

/**
 * Manages animated GIF playback on the canvas.
 */
class GIFAnimator {
    constructor() {
        this.animations = new Map(); // Tracks active GIF animations by ID
        this.frameRequestId = null;
        this.isRunning = false;
        this.gifCounter = 0; // Generates unique animation IDs
        this.generation = 0; // Incremented on stopAll() to cancel in-flight loads
        this.dirtyCanvases = new Set();
        this.canvasSizes = new WeakMap();
    }

    /**
     * Determines whether a data URL represents a GIF.
     */
    isAnimatedGIF(dataURL) {
        return typeof dataURL === "string" && dataURL.startsWith("data:image/gif");
    }

    /**
     * Creates a unique identifier for a GIF animation.
     */
    generateGifId() {
        return `gif_${Date.now()}_${this.gifCounter++}`;
    }

    /**
     * Removes a DOM element if it is currently attached.
     */
    _removeElement(el) {
        if (el && el.parentNode) {
            el.parentNode.removeChild(el);
        }
    }

    /**
     * Creates and initializes a new GIF animation instance.
     *
     * Loads the GIF through SuperGif, extracts frame metadata, and registers
     * the animation for rendering.
     *
     * @returns {Promise<string|null>} A unique GIF ID or null if not animated.
     */
    async createAnimation(dataURL, canvas, x, y, width, height, rotation) {
        const generation = this.generation;
        let container = null;
        try {
            if (!window.SuperGif) {
                throw new Error("libgif.js (SuperGif) is not loaded");
            }

            // Owned hidden container so SuperGif's replacement subtree can be removed cleanly
            container = document.createElement("div");
            container.style.display = "none";
            const img = document.createElement("img");
            img.src = dataURL;
            container.appendChild(img);
            document.body.appendChild(container);

            const gifPlayer = new window.SuperGif({ gif: img });
            await new Promise(resolve => gifPlayer.load(resolve));

            if (generation !== this.generation) {
                gifPlayer.pause();
                this._removeElement(container);
                return null;
            }

            const totalFrames = gifPlayer.get_length();

            // Ignore static (single-frame) GIFs
            if (totalFrames <= 1) {
                this._removeElement(container);
                return null;
            }

            const animation = {
                gifPlayer,
                frames: totalFrames,
                currentFrame: 0,
                displayedFrame: 0,
                cachedFrame: null,
                cachedIndex: -1,
                lastFrameTime: 0,
                canvas,
                x,
                y,
                width,
                height,
                rotation,
                disposed: false,
                containerElement: container
            };

            const gifId = this.generateGifId();
            this.animations.set(gifId, animation);
            this.dirtyCanvases.add(canvas);

            if (!this.isRunning) {
                this.start();
            }

            return gifId;
        } catch (error) {
            this._removeElement(container);
            console.error("Failed to create GIF animation:", error);
            return null;
        }
    }

    /**
     * Renders a single GIF frame to the target canvas.
     */
    renderFrame(animation) {
        const ctx = animation.canvas.getContext("2d");

        if (animation.cachedIndex !== animation.displayedFrame) {
            animation.gifPlayer.move_to(animation.displayedFrame);
            const source = animation.gifPlayer.get_canvas();
            if (!animation.cachedFrame) {
                animation.cachedFrame = document.createElement("canvas");
                animation.cachedFrame.width = source.width;
                animation.cachedFrame.height = source.height;
            }
            const cache = animation.cachedFrame.getContext("2d");
            cache.clearRect(0, 0, source.width, source.height);
            cache.drawImage(source, 0, 0);
            animation.cachedIndex = animation.displayedFrame;
        }
        const frameImage = animation.cachedFrame;

        // Draw the frame
        ctx.save();
        ctx.translate(animation.x, animation.y);
        ctx.rotate((animation.rotation * Math.PI) / 180);
        ctx.drawImage(
            frameImage,
            -animation.width / 2,
            -animation.height / 2,
            animation.width,
            animation.height
        );
        ctx.restore();
    }

    /**
     * Main animation loop. Advances and renders frames based on time.
     */
    animate(timestamp) {
        if (!this.isRunning) return;

        const FRAME_DELAY = 120; // ~8 FPS

        this.animations.forEach((animation, gifId) => {
            if (animation.disposed) {
                if (animation.gifPlayer) {
                    animation.gifPlayer.pause();
                }
                this._removeElement(animation.containerElement);
                this.animations.delete(gifId);
                this.dirtyCanvases.add(animation.canvas);
                return;
            }

            // Initialize first frame timestamp
            if (!animation.lastFrameTime) {
                animation.lastFrameTime = timestamp;
                animation.displayedFrame = animation.currentFrame;
                this.dirtyCanvases.add(animation.canvas);
                return;
            }

            if (timestamp - animation.lastFrameTime >= FRAME_DELAY) {
                animation.displayedFrame = animation.currentFrame;
                this.dirtyCanvases.add(animation.canvas);
                animation.currentFrame = (animation.currentFrame + 1) % animation.frames;
                animation.lastFrameTime = timestamp;
            }
        });

        this.animations.forEach(animation => {
            const canvas = animation.canvas;
            const size = this.canvasSizes.get(canvas);
            if (!size || size.width !== canvas.width || size.height !== canvas.height) {
                this.canvasSizes.set(canvas, { width: canvas.width, height: canvas.height });
                this.dirtyCanvases.add(canvas);
            }
        });

        // GIFs share the overlay. Clear once and redraw every live GIF on a dirty
        // canvas, so moving or removing one cannot erase another overlapping GIF.
        this.dirtyCanvases.forEach(canvas => {
            const ctx = canvas.getContext("2d");
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            this.animations.forEach(animation => {
                if (!animation.disposed && animation.canvas === canvas) {
                    this.renderFrame(animation);
                }
            });
        });
        this.dirtyCanvases.clear();

        if (this.animations.size > 0) {
            this.frameRequestId = requestAnimationFrame(ts => this.animate(ts));
        } else {
            this.isRunning = false;
        }
    }

    /**
     * Starts the animation loop.
     */
    start() {
        if (!this.isRunning) {
            this.isRunning = true;
            this.frameRequestId = requestAnimationFrame(ts => this.animate(ts));
        }
    }

    /**
     * Updates position and rotation of an active animation.
     */
    updatePosition(gifId, x, y, rotation) {
        const animation = this.animations.get(gifId);
        if (animation && !animation.disposed) {
            if (animation.x === x && animation.y === y && animation.rotation === rotation) return;
            animation.x = x;
            animation.y = y;
            animation.rotation = rotation;
            this.dirtyCanvases.add(animation.canvas);
        }
    }

    /**
     * Stops and removes a specific GIF animation, freeing its resources.
     */
    stopAnimation(gifId) {
        const animation = this.animations.get(gifId);
        if (animation) {
            animation.disposed = true;
            // Pause the GIF player and remove the hidden container from the DOM
            if (animation.gifPlayer) {
                animation.gifPlayer.pause();
            }
            this._removeElement(animation.containerElement);
            // Release player reference
            animation.gifPlayer = null;
            this.animations.delete(gifId);
            this.dirtyCanvases.add(animation.canvas);
        }
    }

    /**
     * Stops all animations and resets internal state, freeing all resources.
     */
    stopAll() {
        this.generation += 1;
        this.animations.forEach(anim => {
            anim.disposed = true;
            if (anim.gifPlayer) {
                anim.gifPlayer.pause();
            }
            this._removeElement(anim.containerElement);
            // Release player reference
            anim.gifPlayer = null;
        });
        this.animations.clear();
        this.dirtyCanvases.clear();

        if (this.frameRequestId) {
            cancelAnimationFrame(this.frameRequestId);
            this.frameRequestId = null;
        }

        this.isRunning = false;
    }

    /**
     * Returns how many GIF animations are currently active.
     */
    getActiveCount() {
        return this.animations.size;
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = GIFAnimator;
}

if (typeof window !== "undefined") {
    window.GIFAnimator = GIFAnimator;
}
