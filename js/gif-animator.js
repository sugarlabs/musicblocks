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
 * Keeps pen operations and animated frames in their drawing order while the
 * public overlay canvas remains the composited image read by the application.
 */
class OrderedGIFCompositor {
    constructor(canvas, refresh) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.refresh = refresh;
        this.entries = [];
        this.path = [];
        this.active = false;
        this.penCanvas = null;
        this.scrollState = null;
        this.width = canvas.width;
        this.height = canvas.height;
        this.original = {};
        this._observeCanvasDimensions();
        this._wrapContext();
    }

    _observeCanvasDimensions() {
        // Assigning either dimension resets a canvas, even when its size is unchanged.
        for (const name of ["width", "height"]) {
            let proto = Object.getPrototypeOf(this.canvas);
            while (proto && !Object.getOwnPropertyDescriptor(proto, name)) {
                proto = Object.getPrototypeOf(proto);
            }
            const descriptor = proto && Object.getOwnPropertyDescriptor(proto, name);
            if (!descriptor || !descriptor.get || !descriptor.set) continue;
            Object.defineProperty(this.canvas, name, {
                configurable: true,
                enumerable: descriptor.enumerable,
                get: () => descriptor.get.call(this.canvas),
                set: value => {
                    descriptor.set.call(this.canvas, value);
                    this._resetCanvas();
                }
            });
        }
        for (const method of ["setAttribute", "removeAttribute"]) {
            if (typeof this.canvas[method] !== "function") continue;
            const original = this.canvas[method].bind(this.canvas);
            this.canvas[method] = (name, ...args) => {
                const result = original(name, ...args);
                if (typeof name === "string" && /^(width|height)$/i.test(name)) {
                    this._resetCanvas();
                }
                return result;
            };
        }
    }

    _resetCanvas() {
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        this.entries = this.entries.filter(entry => entry.kind === "gif");
        if (this.active) {
            this.penCanvas = this._newCanvas();
            this.entries.unshift({ kind: "pen", canvas: this._newCanvas() });
        }
        this.scrollState = null;
        this.path = [];
    }

    _newCanvas() {
        const canvas = document.createElement("canvas");
        canvas.width = this.canvas.width;
        canvas.height = this.canvas.height;
        return canvas;
    }

    _wrapContext() {
        const ctx = this.ctx;
        if (typeof ctx.reset === "function") {
            const reset = ctx.reset.bind(ctx);
            ctx.reset = (...args) => {
                const result = reset(...args);
                this._resetCanvas();
                return result;
            };
        }
        const pathMethods = [
            "beginPath",
            "closePath",
            "moveTo",
            "lineTo",
            "arc",
            "rect",
            "bezierCurveTo",
            "quadraticCurveTo",
            "arcTo",
            "ellipse"
        ];
        for (const name of pathMethods) {
            if (typeof ctx[name] !== "function") continue;
            const original = ctx[name].bind(ctx);
            this.original[name] = original;
            ctx[name] = (...args) => {
                this._checkSize();
                if (name === "beginPath") this.path = [];
                else this.path.push([name, args, ctx.getTransform ? ctx.getTransform() : null]);
                return original(...args);
            };
        }
        for (const name of [
            "stroke",
            "fill",
            "fillRect",
            "strokeRect",
            "putImageData",
            "clearRect"
        ]) {
            if (typeof ctx[name] !== "function") continue;
            const original = ctx[name].bind(ctx);
            this.original[name] = original;
            ctx[name] = (...args) => {
                this._checkSize();
                if (!this.active) return original(...args);
                if (name === "clearRect") {
                    for (const entry of this.entries) {
                        if (entry.kind === "pen") {
                            const target = entry.canvas.getContext("2d");
                            this._copyState(target);
                            target.clearRect(...args);
                            const [x, y, width, height] = args;
                            if (
                                entry.scrollCanvas &&
                                x <= 0 &&
                                y <= 0 &&
                                x + width >= this.width &&
                                y + height >= this.height
                            ) {
                                entry.scrollCanvas
                                    .getContext("2d")
                                    .clearRect(
                                        0,
                                        0,
                                        entry.scrollCanvas.width,
                                        entry.scrollCanvas.height
                                    );
                            }
                        }
                    }
                    const pen = this.penCanvas.getContext("2d");
                    this._copyState(pen);
                    pen.clearRect(...args);
                    this._composite();
                    return;
                }
                const pen = this._penLayer();
                this._drawPen(pen.canvas.getContext("2d"), name, args);
                this._drawPen(this.penCanvas.getContext("2d"), name, args);
                return original(...args);
            };
        }
    }

    _drawPen(target, name, args) {
        this._copyState(target);
        if (name === "stroke" || name === "fill") {
            target.beginPath();
            for (const [method, values, transform] of this.path) {
                if (transform && target.setTransform) target.setTransform(transform);
                target[method](...values);
            }
            if (this.ctx.getTransform && target.setTransform) {
                target.setTransform(this.ctx.getTransform());
            }
        }
        target[name](...args);
    }

    _copyState(target) {
        const source = this.ctx;
        for (const name of [
            "fillStyle",
            "strokeStyle",
            "lineWidth",
            "lineCap",
            "lineJoin",
            "miterLimit",
            "globalAlpha",
            "globalCompositeOperation",
            "shadowBlur",
            "shadowColor",
            "shadowOffsetX",
            "shadowOffsetY",
            "filter",
            "imageSmoothingEnabled"
        ]) {
            target[name] = source[name];
        }
        if (source.getTransform && target.setTransform) target.setTransform(source.getTransform());
        if (source.getLineDash && target.setLineDash) target.setLineDash(source.getLineDash());
        target.lineDashOffset = source.lineDashOffset;
    }

    _checkSize() {
        if (this.width === this.canvas.width && this.height === this.canvas.height) return;
        this._resetCanvas();
    }

    _penLayer() {
        let entry = this.entries[this.entries.length - 1];
        if (!entry || entry.kind !== "pen") {
            entry = { kind: "pen", canvas: this._newCanvas() };
            this.entries.push(entry);
        }
        return entry;
    }

    getPenImageData(x, y, width, height) {
        this._checkSize();
        return this.penCanvas.getContext("2d").getImageData(x, y, width, height);
    }

    // Keep an offscreen scroll buffer for each chronological pen layer. The
    // oldest layer inherits the existing scroll history; newer layers start
    // transparent. The shared pen-only image remains the removal fallback.
    prepareScroll(buffer, x, y) {
        if (!this.scrollState || this.scrollState.buffer !== buffer) {
            for (const entry of this.entries) {
                if (entry.kind === "pen") delete entry.scrollCanvas;
            }
            this.scrollState = { buffer, x, y };
            const oldest = this.entries.find(entry => entry.kind === "pen");
            if (oldest) this._syncScrollLayer(oldest, true);
        }
        this.scrollState.x = x;
        this.scrollState.y = y;
        for (const entry of this.entries) {
            if (entry.kind === "pen") this._syncScrollLayer(entry);
        }
    }

    _syncScrollLayer(entry, seed = false) {
        const state = this.scrollState;
        if (!entry.scrollCanvas) {
            entry.scrollCanvas = document.createElement("canvas");
            entry.scrollCanvas.width = state.buffer.width;
            entry.scrollCanvas.height = state.buffer.height;
            if (seed) entry.scrollCanvas.getContext("2d").drawImage(state.buffer, 0, 0);
        }
        const image = entry.canvas.getContext("2d").getImageData(0, 0, this.width, this.height);
        entry.scrollCanvas.getContext("2d").putImageData(image, state.x, state.y);
    }

    finishScroll(image, x, y, shiftX, shiftY) {
        const state = this.scrollState;
        for (const entry of this.entries) {
            if (entry.kind !== "pen") continue;
            const buffer = entry.scrollCanvas;
            const ctx = buffer.getContext("2d");
            if (shiftX !== 0 || shiftY !== 0) {
                const pixels = ctx.getImageData(0, 0, buffer.width, buffer.height);
                ctx.clearRect(0, 0, buffer.width, buffer.height);
                ctx.putImageData(pixels, shiftX, shiftY);
            }
            const pixels = ctx.getImageData(x, y, this.width, this.height);
            entry.canvas.getContext("2d").putImageData(pixels, 0, 0);
        }
        state.x = x;
        state.y = y;
        this.penCanvas = this._newCanvas();
        this.penCanvas.getContext("2d").putImageData(image, 0, 0);
        this._composite();
    }

    add(animation) {
        this._checkSize();
        if (!this.active) {
            const base = this._newCanvas();
            base.getContext("2d").drawImage(this.canvas, 0, 0);
            this.penCanvas = this._newCanvas();
            this.penCanvas.getContext("2d").drawImage(this.canvas, 0, 0);
            this.entries = [{ kind: "pen", canvas: base }];
            this.active = true;
        }
        this.entries.push({ kind: "gif", animation });
    }

    update(animation, deferComposite = false) {
        this._checkSize();
        const index = this.entries.findIndex(entry => entry.animation === animation);
        if (index < 0) return;
        const [entry] = this.entries.splice(index, 1);
        this.entries.push(entry);
        if (!deferComposite) {
            this._compact();
            this._composite();
        }
    }

    remove(animation) {
        this._checkSize();
        const index = this.entries.findIndex(entry => entry.animation === animation);
        if (index < 0) return;
        this.entries.splice(index, 1);
        this._compact();
        if (!this.entries.some(entry => entry.kind === "gif")) {
            const ctx = this.ctx;
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = "source-over";
            ctx.shadowColor = "rgba(0,0,0,0)";
            ctx.filter = "none";
            this.original.clearRect(0, 0, this.canvas.width, this.canvas.height);
            ctx.drawImage(this.penCanvas, 0, 0);
            ctx.restore();
            this.entries = [];
            this.penCanvas = null;
            this.scrollState = null;
            this.active = false;
            if (this.refresh) this.refresh();
        } else {
            this._composite();
        }
    }

    _compact() {
        for (let i = 1; i < this.entries.length;) {
            const previous = this.entries[i - 1];
            const current = this.entries[i];
            if (previous.kind === "pen" && current.kind === "pen") {
                if (this.scrollState) {
                    this._syncScrollLayer(previous);
                    this._syncScrollLayer(current);
                    previous.scrollCanvas.getContext("2d").drawImage(current.scrollCanvas, 0, 0);
                }
                const ctx = previous.canvas.getContext("2d");
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.globalAlpha = 1;
                ctx.globalCompositeOperation = "source-over";
                ctx.shadowColor = "rgba(0,0,0,0)";
                ctx.filter = "none";
                ctx.drawImage(current.canvas, 0, 0);
                ctx.restore();
                this.entries.splice(i, 1);
            } else i++;
        }
    }

    _composite() {
        const ctx = this.ctx;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
        ctx.shadowColor = "rgba(0,0,0,0)";
        ctx.filter = "none";
        this.original.clearRect(0, 0, this.canvas.width, this.canvas.height);
        for (const entry of this.entries) {
            if (entry.kind === "pen") ctx.drawImage(entry.canvas, 0, 0);
            else {
                const a = entry.animation;
                const angle = (a.rotation * Math.PI) / 180;
                if (Number.isFinite(angle) && Number.isFinite(a.x) && Number.isFinite(a.y)) {
                    const cos = Math.cos(angle);
                    const sin = Math.sin(angle);
                    ctx.setTransform(cos, sin, -sin, cos, a.x, a.y);
                    ctx.drawImage(a.cachedFrame, -a.width / 2, -a.height / 2, a.width, a.height);
                    ctx.setTransform(1, 0, 0, 1, 0, 0);
                } else {
                    // Preserve canvas handling of non-finite transform arguments.
                    ctx.save();
                    ctx.translate(a.x, a.y);
                    ctx.rotate(angle);
                    ctx.drawImage(a.cachedFrame, -a.width / 2, -a.height / 2, a.width, a.height);
                    ctx.restore();
                }
            }
        }
        ctx.restore();
        if (this.refresh) this.refresh();
    }
}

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
        this.compositors = new WeakMap();
    }

    attachCanvas(canvas, refresh) {
        let compositor = this.compositors.get(canvas);
        if (!compositor) {
            compositor = new OrderedGIFCompositor(canvas, refresh);
            this.compositors.set(canvas, compositor);
        }
        return compositor;
    }

    getCompositor(canvas) {
        return this.compositors.get(canvas);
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
    async createAnimation(dataURL, canvas, x, y, width, height, rotation, refresh) {
        const generation = this.generation;
        let container = null;
        let gifPlayer = null;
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

            gifPlayer = new window.SuperGif({ gif: img });

            const loaded = await new Promise(resolve => {
                gifPlayer.load(resolve);
            });

            if (loaded === false) {
                gifPlayer.pause();
                this._removeElement(container);
                return null;
            }

            if (generation !== this.generation) {
                gifPlayer.pause();
                this._removeElement(container);
                return null;
            }

            const totalFrames = gifPlayer.get_length();

            // Ignore static (single-frame) GIFs
            if (totalFrames <= 1) {
                gifPlayer.pause();
                this._removeElement(container);
                return null;
            }

            const source = gifPlayer.get_canvas();
            const cachedFrame = document.createElement("canvas");
            cachedFrame.width = source.width;
            cachedFrame.height = source.height;
            const animation = {
                gifPlayer,
                frames: totalFrames,
                currentFrame: 0,
                displayedFrame: 0,
                cachedFrame,
                cachedIndex: -1,
                lastFrameTime: 0,
                compositor: this.attachCanvas(canvas, refresh),
                refresh,
                x,
                y,
                width,
                height,
                rotation,
                disposed: false,
                containerElement: container
            };

            const gifId = this.generateGifId();
            animation.compositor.add(animation);
            this.animations.set(gifId, animation);

            if (!this.isRunning) {
                this.start();
            }

            return gifId;
        } catch (error) {
            if (gifPlayer) gifPlayer.pause();
            this._removeElement(container);
            console.error("Failed to create GIF animation:", error);
            return null;
        }
    }

    /**
     * Copy the displayed decoder frame into the bitmap's independent canvas.
     */
    renderFrame(animation, deferComposite = false) {
        if (animation.cachedIndex !== animation.displayedFrame) {
            animation.gifPlayer.move_to(animation.displayedFrame);
            const source = animation.gifPlayer.get_canvas();
            const cache = animation.cachedFrame.getContext("2d");
            cache.clearRect(0, 0, source.width, source.height);
            cache.drawImage(source, 0, 0);
            animation.cachedIndex = animation.displayedFrame;
        }
        animation.compositor.update(animation, deferComposite);
    }

    /**
     * Advance each animation without clearing the shared pen canvas.
     */
    animate(timestamp) {
        if (!this.isRunning) return;
        const FRAME_DELAY = 120;
        const changed = new Set();
        this.animations.forEach((animation, gifId) => {
            if (animation.disposed) {
                this.stopAnimation(gifId);
                return;
            }
            if (!animation.lastFrameTime) {
                animation.lastFrameTime = timestamp;
                animation.displayedFrame = animation.currentFrame;
                this.renderFrame(animation, true);
                changed.add(animation.compositor);
                return;
            }
            if (timestamp - animation.lastFrameTime >= FRAME_DELAY) {
                animation.displayedFrame = animation.currentFrame;
                this.renderFrame(animation, true);
                changed.add(animation.compositor);
                animation.currentFrame = (animation.currentFrame + 1) % animation.frames;
                animation.lastFrameTime = timestamp;
            }
        });
        for (const compositor of changed) {
            compositor._compact();
            compositor._composite();
        }
        if (this.animations.size > 0) {
            this.frameRequestId = requestAnimationFrame(ts => this.animate(ts));
        } else {
            this.frameRequestId = null;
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
            animation.compositor._checkSize();
            animation.compositor._composite();
        }
    }

    /**
     * Stops and removes a specific GIF animation, freeing its resources.
     */
    stopAnimation(gifId) {
        const animation = this.animations.get(gifId);
        if (!animation) return;
        animation.disposed = true;
        if (animation.gifPlayer) animation.gifPlayer.pause();
        this._removeElement(animation.containerElement);
        animation.compositor.remove(animation);
        animation.gifPlayer = null;
        this.animations.delete(gifId);
        if (animation.refresh) animation.refresh();
    }

    /**
     * Stops all animations and cancels in-flight loads.
     */
    stopAll() {
        this.generation += 1;
        for (const id of this.animations.keys()) this.stopAnimation(id);
        if (this.frameRequestId) cancelAnimationFrame(this.frameRequestId);
        this.frameRequestId = null;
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
