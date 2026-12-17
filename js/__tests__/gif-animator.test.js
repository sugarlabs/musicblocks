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

    beforeEach(() => {
        mockCtx = {
            save: jest.fn(),
            restore: jest.fn(),
            translate: jest.fn(),
            rotate: jest.fn(),
            clearRect: jest.fn(),
            drawImage: jest.fn()
        };
        mockCacheCtx = { clearRect: jest.fn(), drawImage: jest.fn() };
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

        animator = new GIFAnimator();
    });

    afterEach(() => {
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

        test("returns null and cleans up if GIF has <= 1 frame (static)", async () => {
            mockSuperGifInstance.get_length.mockReturnValue(1);

            const id = await animator.createAnimation(validGifData, mockCanvas, 0, 0, 100, 100, 0);

            expect(id).toBeNull();
            expect(animator.getActiveCount()).toBe(0);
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

    describe("renderFrame", () => {
        test("performs correct canvas transformations and drawing", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                50,
                60,
                100,
                100,
                45
            );
            const animation = animator.animations.get(id);
            mockCtx.save.mockClear();
            mockCtx.translate.mockClear();

            animator.renderFrame(animation);
            expect(mockCtx.translate).toHaveBeenCalledWith(50, 60);
            expect(mockCtx.rotate).toHaveBeenCalledWith((45 * Math.PI) / 180);
            expect(mockSuperGifInstance.move_to).toHaveBeenCalledWith(animation.currentFrame);
            expect(mockCtx.drawImage).toHaveBeenCalled();
            expect(mockCtx.restore).toHaveBeenCalledTimes(1);
        });
    });

    describe("Animation Loop (animate)", () => {
        test("advances frames based on time delay", async () => {
            await animator.createAnimation("data:image/gif;", mockCanvas, 0, 0, 100, 100, 0);
            const id = Array.from(animator.animations.keys())[0];
            const animation = animator.animations.get(id);
            const renderSpy = jest.spyOn(animator, "renderFrame");
            jest.advanceTimersByTime(50);
            expect(animation.currentFrame).toBe(0);
            jest.advanceTimersByTime(100);
            expect(animation.currentFrame).toBeGreaterThan(0);
            expect(renderSpy).toHaveBeenCalled();
        });

        test("cleans up disposed animations during loop", async () => {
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

            animation.disposed = true;
            animator.animate(performance.now());

            expect(mockSuperGifInstance.pause).toHaveBeenCalled();
            expect(animator.animations.has(id)).toBe(false);
            expect(document.body.querySelectorAll("img").length).toBe(0);
        });

        test("handles disposed animation when containerElement is already detached", async () => {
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
            animation.containerElement.parentNode.removeChild(animation.containerElement);
            animation.disposed = true;

            expect(() => animator.animate(performance.now())).not.toThrow();
            expect(mockSuperGifInstance.pause).toHaveBeenCalled();
            expect(animator.animations.has(id)).toBe(false);
        });
    });

    describe("Control Methods", () => {
        test("moving a GIF clears its old pixels and redraws both overlapping animations", async () => {
            const first = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            await animator.createAnimation("data:image/gif;", mockCanvas, 25, 25, 30, 30, 0);
            animator.animate(1);
            mockCtx.clearRect.mockClear();
            mockCtx.drawImage.mockClear();
            mockCtx.translate.mockClear();

            animator.updatePosition(first, 200, 200, 45);
            animator.animate(2);

            expect(mockCtx.clearRect).toHaveBeenCalledWith(
                0,
                0,
                mockCanvas.width,
                mockCanvas.height
            );
            expect(mockCtx.drawImage).toHaveBeenCalledTimes(2);
            expect(mockCtx.translate).toHaveBeenCalledWith(200, 200);
            expect(mockCtx.translate).toHaveBeenCalledWith(25, 25);
        });

        test("stopping one GIF redraws the remaining animation on the shared canvas", async () => {
            const first = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            await animator.createAnimation("data:image/gif;", mockCanvas, 25, 25, 30, 30, 0);
            animator.animate(1);
            mockCtx.clearRect.mockClear();
            mockCtx.drawImage.mockClear();

            animator.stopAnimation(first);
            animator.animate(2);

            expect(mockCtx.clearRect).toHaveBeenCalledWith(
                0,
                0,
                mockCanvas.width,
                mockCanvas.height
            );
            expect(mockCtx.drawImage).toHaveBeenCalledTimes(1);
        });

        test("rotation and canvas resize redraw at the new geometry", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            animator.animate(1);
            mockCanvas.width = 640;
            mockCanvas.height = 480;
            mockCtx.clearRect.mockClear();
            mockCtx.rotate.mockClear();
            animator.updatePosition(id, 20, 20, 90);
            animator.animate(2);
            expect(mockCtx.clearRect).toHaveBeenCalledWith(0, 0, 640, 480);
            expect(mockCtx.rotate).toHaveBeenCalledWith(Math.PI / 2);
        });

        test("moving one GIF does not advance another GIF's displayed frame", async () => {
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
            animator.animate(1);
            animator.animate(121);
            const frame = animator.animations.get(second).displayedFrame;
            mockSuperGifInstance.move_to.mockClear();
            animator.updatePosition(first, 200, 200, 0);
            animator.animate(122);
            expect(animator.animations.get(second).displayedFrame).toBe(frame);
            expect(mockSuperGifInstance.move_to).not.toHaveBeenCalled();
        });

        test("copies a new decoded frame once and reuses that snapshot while moving", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                20,
                20,
                30,
                30,
                0
            );
            animator.animate(1);
            expect(mockCacheCtx.drawImage).toHaveBeenCalledTimes(1);
            mockSuperGifInstance.move_to.mockClear();
            animator.updatePosition(id, 40, 20, 0);
            animator.animate(2);
            expect(mockSuperGifInstance.move_to).not.toHaveBeenCalled();
            expect(mockCacheCtx.drawImage).toHaveBeenCalledTimes(1);
            animator.animate(121);
            animator.animate(241);
            expect(mockSuperGifInstance.move_to).toHaveBeenCalledWith(1);
            expect(mockCacheCtx.clearRect).toHaveBeenCalledTimes(2);
            expect(mockCacheCtx.drawImage).toHaveBeenCalledTimes(2);
        });

        test("redraws an unchanged animation after its canvas is resized", async () => {
            await animator.createAnimation("data:image/gif;", mockCanvas, 20, 20, 30, 30, 0);
            animator.animate(1);
            mockCtx.drawImage.mockClear();
            mockCanvas.width = 640;
            animator.animate(2);
            expect(mockCtx.drawImage).toHaveBeenCalledTimes(1);
        });

        test("updatePosition updates animation coordinates", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                0,
                0,
                100,
                100,
                0
            );

            animator.updatePosition(id, 200, 300, 90);
            const anim = animator.animations.get(id);

            expect(anim.x).toBe(200);
            expect(anim.y).toBe(300);
            expect(anim.rotation).toBe(90);
        });

        test("stopAnimation marks animation as disposed", async () => {
            const id = await animator.createAnimation(
                "data:image/gif;",
                mockCanvas,
                0,
                0,
                100,
                100,
                0
            );
            const anim = animator.animations.get(id);

            animator.stopAnimation(id);
            expect(animator.animations.has(id)).toBe(false);
            expect(anim.disposed).toBe(true);
        });
        test("stopAll clears all animations and stops loop", async () => {
            await animator.createAnimation("data:image/gif;", mockCanvas, 0, 0, 100, 100, 0);
            await animator.createAnimation("data:image/gif;", mockCanvas, 10, 10, 100, 100, 0);

            expect(animator.getActiveCount()).toBe(2);

            animator.stopAll();

            expect(animator.getActiveCount()).toBe(0);
            expect(animator.isRunning).toBe(false);
        });
    });
});
