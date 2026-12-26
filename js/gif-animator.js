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
    constructor(onFrameRendered = null) {
        this.animations = new Map(); // Tracks active GIF animations by ID
        this.frameRequestId = null;
        this.isRunning = false;
        this.gifCounter = 0; // Generates unique animation IDs
        this.generation = 0; // Incremented on stopAll() to cancel in-flight loads
        this.onFrameRendered = onFrameRendered;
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

        // Clear only the region occupied by the GIF
        ctx.save();
        ctx.translate(animation.x, animation.y);
        ctx.rotate((animation.rotation * Math.PI) / 180);
        ctx.clearRect(
            -animation.width / 2 - 2,
            -animation.height / 2 - 2,
            animation.width + 4,
            animation.height + 4
        );
        ctx.restore();

        // Decode the next frame
        animation.gifPlayer.move_to(animation.currentFrame);
        const frameImage = animation.gifPlayer.get_canvas();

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

        if (typeof this.onFrameRendered === "function") {
            this.onFrameRendered();
        }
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
                return;
            }

            // Initialize first frame timestamp
            if (!animation.lastFrameTime) {
                animation.lastFrameTime = timestamp;
                this.renderFrame(animation);
                return;
            }

            if (timestamp - animation.lastFrameTime >= FRAME_DELAY) {
                this.renderFrame(animation);
                animation.currentFrame = (animation.currentFrame + 1) % animation.frames;
                animation.lastFrameTime = timestamp;
            }
        });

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
            animation.x = x;
            animation.y = y;
            animation.rotation = rotation;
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
