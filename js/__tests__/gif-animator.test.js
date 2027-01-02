/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

const GIFAnimator = require("../gif-animator");

describe("GIFAnimator", () => {
    let animator;
    let mockCanvas;
    let mockCtx;
    let mockSuperGifInstance;
    let mockCacheCtx;
    let animationFrames;

    function runNextAnimationFrame(timestamp) {
        const next = animationFrames.entries().next().value;
        if (!next) throw new Error("No animation frame is queued");
        const [id, callback] = next;
        animationFrames.delete(id);
        callback(timestamp);
    }

    beforeEach(() => {
        mockCtx = {
            save: jest.fn(),
            restore: jest.fn(),
            translate: jest.fn(),
            rotate: jest.fn(),
            clearRect: jest.fn(),
            reset: jest.fn(),
            drawImage: jest.fn(),
            setTransform: jest.fn(),
            fillRect: jest.fn(),
            beginPath: jest.fn(),
            moveTo: jest.fn(),
            lineTo: jest.fn(),
            stroke: jest.fn()
        };
        mockCacheCtx = {
            save: jest.fn(),
            restore: jest.fn(),
            setTransform: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn(),
            getImageData: jest.fn(() => ({ width: 300, height: 150, data: [] })),
            putImageData: jest.fn(),
            fillRect: jest.fn(),
            beginPath: jest.fn(),
            moveTo: jest.fn(),
            lineTo: jest.fn(),
            stroke: jest.fn()
        };
        jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(mockCacheCtx);

        mockCanvas = document.createElement("canvas");
        mockCanvas.getContext = jest.fn(type => {
            if (type === "2d") return mockCtx;
            return null;
        });
        mockSuperGifInstance = {
            load: jest.fn(callback => callback()),
            get_length: jest.fn(() => 5),
            get_canvas: jest.fn(() => document.createElement("canvas")),
            move_to: jest.fn(),
            pause: jest.fn()
        };

        window.SuperGif = jest.fn(() => mockSuperGifInstance);
        jest.useFakeTimers();
        animationFrames = new Map();
        let nextAnimationFrameId = 1;
        jest.spyOn(global, "requestAnimationFrame").mockImplementation(callback => {
            const id = nextAnimationFrameId++;
            animationFrames.set(id, callback);
            return id;
        });
        jest.spyOn(global, "cancelAnimationFrame").mockImplementation(id =>
            animationFrames.delete(id)
        );

        animator = new GIFAnimator();
    });

    afterEach(() => {
        animator.stopAll();
        jest.clearAllTimers();
        jest.clearAllMocks();
        jest.restoreAllMocks();
        jest.useRealTimers();
        document.body.innerHTML = "";
    });

    test("Constructor initializes default state", () => {
        expect(animator.animations).toBeInstanceOf(Map);
        expect(animator.animations.size).toBe(0);
        expect(animator.isRunning).toBe(false);
    });

    test("isAnimatedGIF correctly identifies GIF data URLs", () => {
        expect(animator.isAnimatedGIF("data:image/gif;base64,AAAA")).toBe(true);
        expect(animator.isAnimatedGIF("data:image/png;base64,AAAA")).toBe(false);
        expect(animator.isAnimatedGIF("not a url")).toBe(false);
    });

    test("generateGifId creates unique IDs", () => {
        const id1 = animator.generateGifId();
        const id2 = animator.generateGifId();
        expect(id1).not.toBe(id2);
        expect(id1).toContain("gif_");
    });

    describe("createAnimation", () => {
        const validGifData =
            "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

        test("successfully creates an animation entry for valid animated GIF", async () => {
            const id = await animator.createAnimation(
                validGifData,
                mockCanvas,
                10,
                10,
                100,
                100,
                0
            );

            expect(window.SuperGif).toHaveBeenCalled();
            expect(mockSuperGifInstance.load).toHaveBeenCalled();
            expect(id).not.toBeNull();
            expect(mockSuperGifInstance.pause).not.toHaveBeenCalled();
            expect(animator.getActiveCount()).toBe(1);
            expect(animator.isRunning).toBe(true);
        });

        test("returns null and cleans up when GIF loading fails", async () => {
            mockSuperGifInstance.load.mockImplementation(callback => {
                callback(false);
            });

            const id = await animator.createAnimation(
                validGifData,
                mockCanvas,
                10,
                10,
                100,
                100,
                0
            );

            expect(mockSuperGifInstance.load).toHaveBeenCalled();
            expect(id).toBeNull();
            expect(animator.getActiveCount()).toBe(0);
            expect(animator.isRunning).toBe(false);
            expect(mockSuperGifInstance.pause).toHaveBeenCalled();
            expect(document.body.querySelectorAll("img").length).toBe(0);
        });

        test("returns null and cleans up if GIF has <= 1 frame (static)", async () => {
            mockSuperGifInstance.get_length.mockReturnValue(1);

            const id = await animator.createAnimation(validGifData, mockCanvas, 0, 0, 100, 100, 0);

            expect(id).toBeNull();
            expect(animator.getActiveCount()).toBe(0);
            expect(mockSuperGifInstance.pause).toHaveBeenCalled();
            expect(document.body.querySelectorAll("img").length).toBe(0);
        });

        test("throws error if SuperGif library is missing", async () => {
            delete window.SuperGif;
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            const id = await animator.createAnimation(validGifData, mockCanvas, 0, 0, 100, 100, 0);

            expect(id).toBeNull();
            expect(consoleSpy).toHaveBeenCalledWith(
                "Failed to create GIF animation:",
                expect.any(Error)
            );
            consoleSpy.mockRestore();
        });

        test("releases the decoder if registering a compositor fails", async () => {
            jest.spyOn(animator, "attachCanvas").mockReturnValue({
                add: () => {
                    throw new Error("compositor failed");
                }
            });
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const id = await animator.createAnimation(validGifData, mockCanvas, 0, 0, 100, 100, 0);
            expect(id).toBeNull();
            expect(animator.getActiveCount()).toBe(0);
            expect(mockSuperGifInstance.pause).toHaveBeenCalled();
            expect(document.body.querySelectorAll("img")).toHaveLength(0);
            consoleSpy.mockRestore();
        });

        test("aborts registration and cleans up decoder subtree if stopAll() is called mid-load", async () => {
            let resolveLoad;
            mockSuperGifInstance.load.mockImplementation(callback => {
                resolveLoad = callback;
            });
            const startSpy = jest.spyOn(animator, "start");

            const pending = animator.createAnimation(validGifData, mockCanvas, 0, 0, 100, 100, 0);
            const img = document.body.querySelector("img");
            expect(img).not.toBeNull();

            // Simulate SuperGif replacing the <img> with a div.jsgif subtree
            const decoderSubtree = document.createElement("div");
            decoderSubtree.className = "jsgif";
            img.parentNode.replaceChild(decoderSubtree, img);

            animator.stopAll();
            resolveLoad();
            const id = await pending;

            expect(id).toBeNull();
            expect(mockSuperGifInstance.pause).toHaveBeenCalled();
            expect(animator.getActiveCount()).toBe(0);
            expect(animator.isRunning).toBe(false);
            expect(startSpy).not.toHaveBeenCalled();
            expect(document.body.querySelectorAll(".jsgif").length).toBe(0);
            expect(document.body.querySelectorAll("img").length).toBe(0);
        });
    });

    describe("ordered compositing and lifecycle", () => {
        test("scroll keeps pen layers on their original sides of the GIF", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            const animation = animator.animations.get(id);
            runNextAnimationFrame(20);
            mockCtx.fillRect(1, 2, 3, 4);
            const compositor = animation.compositor;
            const buffer = document.createElement("canvas");
            buffer.width = 900;
            buffer.height = 450;
            const image = { width: 300, height: 150, data: [] };
            compositor.prepareScroll(buffer, 20, 20);
            compositor.finishScroll(image, 25, 15, 5, -5);
            expect(compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif", "pen"]);
            expect(mockCacheCtx.putImageData).toHaveBeenCalledWith(image, 0, 0);
            animator.renderFrame(animation);
            expect(compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif"]);
        });

        test("clearing artwork also clears hidden scroll history while another GIF stays active", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            const animation = animator.animations.get(id);
            runNextAnimationFrame(20);
            const compositor = animation.compositor;
            const buffer = document.createElement("canvas");
            buffer.width = 900;
            buffer.height = 450;
            compositor.prepareScroll(buffer, 20, 20);

            // Model pen pixels that have scrolled outside the visible viewport.
            // They remain in this per-layer buffer until a full Clear invalidates it.
            const entry = compositor.entries.find(layer => layer.kind === "pen");
            let staleArtwork = true;
            let restoredPixels;
            const scrollContext = {
                clearRect: jest.fn(() => {
                    staleArtwork = false;
                }),
                getImageData: jest.fn(() => {
                    const data = new Uint8ClampedArray(300 * 150 * 4);
                    if (staleArtwork) data.set([0, 255, 0, 255], 0);
                    restoredPixels = { width: 300, height: 150, data };
                    return restoredPixels;
                }),
                putImageData: jest.fn(),
                drawImage: jest.fn()
            };
            entry.scrollCanvas.getContext = jest.fn(() => scrollContext);

            // This is the full overlay clear made by Painter.doClear(). The other
            // turtle's GIF is still active and the scroll buffer is then restored.
            mockCtx.clearRect(0, 0, mockCanvas.width, mockCanvas.height);
            compositor.finishScroll(
                { width: 300, height: 150, data: new Uint8ClampedArray(300 * 150 * 4) },
                25,
                20,
                0,
                0
            );

            expect(animator.getActiveCount()).toBe(1);
            expect(scrollContext.clearRect).toHaveBeenCalledWith(0, 0, buffer.width, buffer.height);
            expect(restoredPixels.data.slice(0, 4)).toEqual(new Uint8ClampedArray(4));
        });

        test.each(["property", "attribute", "context"])(
            "same-size %s reset discards retained artwork before later frames and removal",
            async method => {
                const id = await animator.createAnimation(
                    "data:image/gif;",
                    mockCanvas,
                    0,
                    0,
                    30,
                    30,
                    0
                );
                const animation = animator.animations.get(id);
                runNextAnimationFrame(20);
                mockCtx.fillRect(1, 2, 3, 4);
                const oldPen = animation.compositor.penCanvas;
                const width = mockCanvas.width;
                if (method === "property") mockCanvas.width = width;
                else if (method === "attribute") mockCanvas.setAttribute("width", String(width));
                else mockCtx.reset();
                expect(animation.compositor.penCanvas).not.toBe(oldPen);
                expect(animation.compositor.entries.map(entry => entry.kind)).toEqual([
                    "pen",
                    "gif"
                ]);
                mockCtx.drawImage.mockClear();
                animator.renderFrame(animation);
                animator.updatePosition(id, 40, 40, 0);
                animator.stopAnimation(id);
                expect(mockCtx.drawImage.mock.calls.some(call => call[0] === oldPen)).toBe(false);
            }
        );

        test("reset creates a fresh base layer that seeds returning scroll history", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            const animation = animator.animations.get(id);
            runNextAnimationFrame(20);
            const compositor = animation.compositor;
            const oldLayers = compositor.entries.filter(entry => entry.kind === "pen");
            const width = mockCanvas.width;
            mockCanvas.width = width;
            expect(compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif"]);
            expect(oldLayers).not.toContain(compositor.entries[0]);
            const buffer = document.createElement("canvas");
            mockCacheCtx.drawImage.mockClear();
            compositor.prepareScroll(buffer, 20, 20);
            expect(mockCacheCtx.drawImage).toHaveBeenCalledWith(buffer, 0, 0);
        });

        test("composites due frames once per canvas, preserving frame order", async () => {
            const first = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                0,
                0,
                30,
                30,
                0
            );
            const second = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                10,
                10,
                30,
                30,
                0
            );
            const a = animator.animations.get(first);
            const b = animator.animations.get(second);
            const composite = jest.spyOn(a.compositor, "_composite");
            runNextAnimationFrame(20);
            expect(composite).toHaveBeenCalledTimes(1);
            expect(
                a.compositor.entries
                    .filter(entry => entry.kind === "gif")
                    .map(entry => entry.animation)
            ).toEqual([a, b]);
            mockCtx.fillRect(1, 2, 3, 4);
            runNextAnimationFrame(150);
            expect(composite).toHaveBeenCalledTimes(2);
            expect(a.compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif", "gif"]);
            animator.updatePosition(first, 40, 40, 0);
            expect(composite).toHaveBeenCalledTimes(3);
        });

        test("batches independently for each canvas", async () => {
            const otherCanvas = document.createElement("canvas");
            const otherCtx = Object.fromEntries(
                Object.keys(mockCacheCtx).map(name => [name, jest.fn()])
            );
            otherCanvas.getContext = jest.fn(() => otherCtx);
            const first = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                0,
                0,
                30,
                30,
                0
            );
            const second = await animator.createAnimation(
                "data:image/gif;",
                otherCanvas,
                0,
                0,
                30,
                30,
                0
            );
            const a = animator.animations.get(first).compositor;
            const b = animator.animations.get(second).compositor;
            const drawA = jest.spyOn(a, "_composite");
            const drawB = jest.spyOn(b, "_composite");
            runNextAnimationFrame(20);
            expect(drawA).toHaveBeenCalledTimes(1);
            expect(drawB).toHaveBeenCalledTimes(1);
        });

        test("composites the cached frame instead of the decoder canvas after movement", async () => {
            const decoderCanvas = document.createElement("canvas");
            mockSuperGifInstance.get_canvas.mockReturnValue(decoderCanvas);
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            const animation = animator.animations.get(id);
            runNextAnimationFrame(20);
            expect(animation.cachedFrame).not.toBe(decoderCanvas);
            expect(mockCacheCtx.drawImage).toHaveBeenCalledWith(decoderCanvas, 0, 0);
            expect(mockCtx.drawImage).toHaveBeenCalledWith(animation.cachedFrame, -15, -15, 30, 30);
            mockCtx.drawImage.mockClear();
            mockCacheCtx.drawImage.mockClear();
            animator.updatePosition(id, 200, 210, 90);
            expect(mockCtx.drawImage).toHaveBeenCalledWith(animation.cachedFrame, -15, -15, 30, 30);
            expect(mockCacheCtx.drawImage).not.toHaveBeenCalled();
        });

        test("movement preserves layer order until the next frame", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            const animation = animator.animations.get(id);
            runNextAnimationFrame(20);
            mockCtx.fillRect(1, 2, 3, 4);
            const compositor = animation.compositor;
            const entries = compositor.entries.slice();
            const composite = jest.spyOn(compositor, "_composite");
            animator.updatePosition(id, 40, 40, 90);
            expect(compositor.entries).toEqual(entries);
            expect(composite).toHaveBeenCalledTimes(1);
            expect(animation).toMatchObject({ x: 40, y: 40, rotation: 90 });
            animator.renderFrame(animation);
            expect(compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif"]);
        });

        test("frame updates and pen draws create chronological layers", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            const animation = animator.animations.get(id);
            runNextAnimationFrame(20);
            const compositor = animation.compositor;
            expect(compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif"]);
            mockCtx.fillRect(1, 2, 3, 4);
            expect(mockCacheCtx.fillRect).toHaveBeenCalledWith(1, 2, 3, 4);
            expect(compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif", "pen"]);
            animator.renderFrame(animation);
            expect(compositor.entries.map(entry => entry.kind)).toEqual(["pen", "gif"]);
            expect(compositor.entries[1].animation).toBe(animation);
        });

        test("moving one animation preserves the other and updates its position", async () => {
            const first = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            const second = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                25,
                25,
                30,
                30,
                0
            );
            runNextAnimationFrame(20);
            const a = animator.animations.get(first),
                b = animator.animations.get(second);
            animator.updatePosition(first, 200, 210, 90);
            expect(a).toMatchObject({ x: 200, y: 210, rotation: 90 });
            expect(
                a.compositor.entries
                    .filter(entry => entry.kind === "gif")
                    .map(entry => entry.animation)
            ).toEqual([a, b]);
        });

        test.each(["stop", "dispose"])(
            "removing the final animation via %s restores pen and stops scheduling",
            async method => {
                const id = await animator.createAnimation(
                    "data:image/gif;",
                    mockCanvas,
                    0,
                    0,
                    100,
                    100,
                    0
                );
                const animation = animator.animations.get(id);
                runNextAnimationFrame(20);
                mockCtx.fillRect(1, 2, 3, 4);
                if (method === "stop") animator.stopAnimation(id);
                else animation.disposed = true;
                runNextAnimationFrame(40);
                expect(animation.compositor.active).toBe(false);
                expect(animation.compositor.entries).toEqual([]);
                expect(animator.getActiveCount()).toBe(0);
                expect(animator.isRunning).toBe(false);
            }
        );

        test("stopAll removes animations, decoder nodes and scheduled work", async () => {
            await animator.createAnimation("data:image/gif;", mockCanvas, 0, 0, 100, 100, 0);
            await animator.createAnimation("data:image/gif;", mockCanvas, 10, 10, 100, 100, 0);
            animator.stopAll();
            expect(document.body.querySelectorAll("img")).toHaveLength(0);
            expect(animator.getActiveCount()).toBe(0);
            expect(animator.isRunning).toBe(false);
            expect(animationFrames.size).toBe(0);
        });
    });
});
