/* global beforeEach, Cypress, cy, describe, it, expect */

/**
 * @license
 * Copyright (C) 2026 Music Blocks Contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Chromium can round translucent blends by one channel value differently on
// separate 2D canvas backends, even on clean master without GIFs. Require the
// exact transparency mask and bound all channels relative to the reference.
function expectTranslucentPixels(actual, expected, width) {
    expect(actual.length, "pixel array length").to.equal(expected.length);
    let first = null;
    let errors = 0;
    for (let i = 0; i < expected.length; i += 4) {
        const actualAlpha = actual[i + 3];
        const expectedAlpha = expected[i + 3];
        const differentMask = (actualAlpha === 0) !== (expectedAlpha === 0);
        const translucent =
            actualAlpha > 0 && actualAlpha < 255 && expectedAlpha > 0 && expectedAlpha < 255;
        let exceedsRounding = false;
        for (let channel = 0; channel < 4; channel++) {
            if (Math.abs(actual[i + channel] - expected[i + channel]) > (translucent ? 1 : 0)) {
                exceedsRounding = true;
            }
        }
        if (differentMask || exceedsRounding) {
            errors++;
            if (first === null) {
                const pixel = i / 4;
                first = {
                    x: pixel % width,
                    y: Math.floor(pixel / width),
                    expected: Array.from(expected.slice(i, i + 4)),
                    actual: Array.from(actual.slice(i, i + 4))
                };
            }
        }
    }
    expect(errors, `pixels outside rounding bounds; first: ${JSON.stringify(first)}`).to.equal(0);
}

describe("GIF movement and pen artwork", { retries: 0 }, () => {
    beforeEach(function () {
        expect(this.currentTest.retries(), "effective test retries").to.equal(0);
    });

    it("preserves pen and GIF order immediately through scrolling", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                const animator = activity.gifAnimator;
                turtle.painter.doPenUp();
                ctx.fillStyle = "#00ff00";
                ctx.fillRect(340, 250, 120, 100);
                const id = await animator.createAnimation(
                    `data:image/gif;base64,${data}`,
                    turtle.canvas,
                    400,
                    300,
                    80,
                    80,
                    0
                );
                win.cancelAnimationFrame(animator.frameRequestId);
                animator.isRunning = false;
                const animation = animator.animations.get(id);
                animation.gifPlayer.pause();
                animation.displayedFrame = 0;
                animator.renderFrame(animation);
                ctx.fillStyle = "#0000ff";
                ctx.fillRect(395, 295, 10, 10);
                const pixel = x => Array.from(ctx.getImageData(x, 300, 1, 1).data);
                const red = pixel(380);
                const blue = pixel(400);
                const reference = win.document.createElement("canvas");
                reference.width = 80;
                reference.height = 80;
                const referenceCtx = reference.getContext("2d");
                referenceCtx.drawImage(animation.cachedFrame, 0, 0, 80, 80);
                expect(red).to.deep.equal(Array.from(referenceCtx.getImageData(20, 40, 1, 1).data));
                expect(blue).to.deep.equal([0, 0, 255, 255]);
                turtle.painter.doScrollXY(0, 0);
                expect(pixel(380)).to.deep.equal(red);
                expect(pixel(400)).to.deep.equal(blue);
                turtle.painter.doScrollXY(40, 0);
                expect(pixel(380)).to.deep.equal(red);
                expect(pixel(438)).to.deep.equal(blue);
                animator.stopAnimation(id);
            });
        });
    });

    it("does not restore cleared pen history when scrolling with another turtle's GIF active", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const clearingTurtle = activity.turtles.getTurtle(0);
                activity.turtles.addTurtle(null, null);
                const gifTurtle = activity.turtles.getTurtle(activity.turtles.getTurtleCount() - 1);
                const animator = activity.gifAnimator;
                clearingTurtle.painter.doPenUp();
                gifTurtle.painter.doPenUp();

                const gifId = await animator.createAnimation(
                    `data:image/gif;base64,${data}`,
                    gifTurtle.canvas,
                    150,
                    150,
                    60,
                    60,
                    0
                );
                win.cancelAnimationFrame(animator.frameRequestId);
                animator.isRunning = false;
                const animation = animator.animations.get(gifId);
                animation.gifPlayer.pause();
                animation.displayedFrame = 0;
                animator.renderFrame(animation);

                const ctx = clearingTurtle.ctx;
                const x = Math.floor(clearingTurtle.canvas.width * 0.7);
                const y = Math.floor(clearingTurtle.canvas.height * 0.5);
                const delta = Math.floor(clearingTurtle.canvas.width * 0.5);
                const pixel = () => Array.from(ctx.getImageData(x, y, 1, 1).data);
                ctx.fillStyle = "#00ff00";
                ctx.fillRect(x, y, 1, 1);
                clearingTurtle.painter.doScrollXY(delta, 0);
                expect(pixel()).to.deep.equal([0, 0, 0, 0]);

                clearingTurtle.painter.doClear(false, false, false);
                clearingTurtle.painter.doPenUp();
                expect(animator.getActiveCount()).to.equal(1);
                clearingTurtle.painter.doScrollXY(-delta, 0);

                expect(pixel(), "cleared pen history after scrolling back").to.deep.equal([
                    0, 0, 0, 0
                ]);
                animator.stopAnimation(gifId);
            });
        });
    });

    it("restores offscreen artwork after reset without resurrecting cleared history", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading()).to.equal(false);
                expect(activity.keyboardEnableFlag).to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const animator = activity.gifAnimator;
                const ctx = turtle.ctx;
                turtle.painter.doPenUp();
                const id = await animator.createAnimation(
                    `data:image/gif;base64,${data}`,
                    turtle.canvas,
                    150,
                    150,
                    60,
                    60,
                    0
                );
                win.cancelAnimationFrame(animator.frameRequestId);
                animator.isRunning = false;
                const animation = animator.animations.get(id);
                animation.gifPlayer.pause();
                animation.displayedFrame = 0;
                animator.renderFrame(animation);
                const x = Math.floor(turtle.canvas.width * 0.7);
                const y = Math.floor(turtle.canvas.height * 0.5);
                const delta = Math.floor(turtle.canvas.width * 0.5);
                const width = turtle.canvas.width;
                const pixel = () => Array.from(ctx.getImageData(x, y, 1, 1).data);
                const empty = [0, 0, 0, 0];
                ctx.fillStyle = "#00ff00";
                ctx.fillRect(x, y, 1, 1);
                turtle.painter.doScrollXY(delta, 0);
                expect(pixel()).to.deep.equal(empty);
                turtle.canvas.width = width;
                turtle.painter.doScrollXY(-delta, 0);
                expect(pixel(), "returning artwork while GIF remains active").to.deep.equal([
                    0, 255, 0, 255
                ]);
                turtle.painter.doScrollXY(delta, 0);
                turtle.canvas.width = width;
                turtle.painter.doClear(false, false, false);
                turtle.painter.doPenUp();
                expect(animator.getActiveCount()).to.equal(1);
                turtle.painter.doScrollXY(-delta, 0);
                expect(pixel(), "cleared history after reset and scroll").to.deep.equal(empty);
                animator.stopAnimation(id);
                expect(pixel(), "cleared history after final GIF removal").to.deep.equal(empty);
            });
        });
    });

    it("keeps sensor and export pixels correct across mixed GIF operations", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading()).to.equal(false);
                expect(activity.keyboardEnableFlag).to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                const animator = activity.gifAnimator;
                const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
                const gif = `data:image/gif;base64,${data}`;
                turtle.painter.doPenUp();
                ctx.clearRect(0, 0, turtle.canvas.width, turtle.canvas.height);
                turtle.container.x = 300;
                turtle.container.y = 300;
                turtle.orientation = 0;
                await turtle.doShowImage(80, gif);
                const first = turtle._activeGifId;
                const firstAnimation = animator.animations.get(first);
                win.cancelAnimationFrame(animator.frameRequestId);
                animator.isRunning = false;
                firstAnimation.gifPlayer.pause();
                firstAnimation.displayedFrame = 0;
                animator.renderFrame(firstAnimation);
                const second = await animator.createAnimation(
                    gif,
                    turtle.canvas,
                    550,
                    300,
                    80,
                    80,
                    0
                );
                win.cancelAnimationFrame(animator.frameRequestId);
                animator.isRunning = false;
                const secondAnimation = animator.animations.get(second);
                secondAnimation.gifPlayer.pause();
                secondAnimation.displayedFrame = 0;
                animator.renderFrame(secondAnimation);
                expect(animator.getActiveCount()).to.equal(2);
                ctx.fillStyle = "#0000ff";
                ctx.fillRect(395, 295, 10, 10);
                turtle.container.x = 400;
                turtle.orientation = 90;
                turtle._updateMediaPositions();
                expect(pixel(400, 300)).to.deep.equal([0, 0, 255, 255]);
                expect(pixel(550, 300)[0]).to.be.greaterThan(200);
                const sensor = activity.blocks.protoBlockDict.getcolorpixel;
                expect(Array.from(sensor.getPixelData(400, 300))).to.deep.equal(pixel(400, 300));
                const exported = new win.Image();
                exported.src = turtle.canvas.toDataURL("image/png");
                await exported.decode();
                const copy = win.document.createElement("canvas");
                copy.width = turtle.canvas.width;
                copy.height = turtle.canvas.height;
                const copyCtx = copy.getContext("2d");
                copyCtx.drawImage(exported, 0, 0);
                expect(Array.from(copyCtx.getImageData(400, 300, 1, 1).data)).to.deep.equal(
                    pixel(400, 300)
                );
                animator.renderFrame(firstAnimation);
                expect(pixel(400, 300)[0]).to.be.greaterThan(200);
                turtle.painter.doScrollXY(40, 0);
                expect(animator.getActiveCount()).to.equal(2);
                const width = turtle.canvas.width;
                turtle.canvas.width = width;
                animator.updatePosition(second, 560, 300, 45);
                expect(animator.getActiveCount()).to.equal(2);
                turtle.canvas.width = width + 1;
                animator.updatePosition(second, 570, 300, 90);
                expect(animator.getActiveCount()).to.equal(2);
                expect(pixel(570, 300)[0]).to.be.greaterThan(200);
                ctx.fillStyle = "#00ff00";
                ctx.fillRect(700, 400, 1, 1);
                const video = win.document.createElement("canvas");
                video.width = 20;
                video.height = 20;
                video.getContext("2d").fillRect(0, 0, 20, 20);
                turtle.doShowVideoFrame(50, video, 20, 20);
                expect(animator.getActiveCount()).to.equal(1);
                expect(animator.animations.has(first)).to.equal(false);
                expect(pixel(700, 400)).to.deep.equal([0, 255, 0, 255]);
                animator.stopAnimation(second);
                expect(pixel(700, 400)).to.deep.equal([0, 255, 0, 255]);
                turtle.painter.doClearMedia();
                expect(animator.getActiveCount()).to.equal(0);
                expect(win.document.querySelectorAll(".jsgif")).to.have.length(0);
            });
        });
    });

    it("presents an automatically animated frame on the stage", () => {
        let previousFrameTime;
        const assertPresentedFrame = win => {
            const activity = win.ActivityContext.getActivity();
            const turtle = activity.turtles.getTurtle(0);
            const animation = activity.gifAnimator.animations.get(turtle._activeGifId);
            expect(animation && animation.cachedIndex).to.be.at.least(0);
            const reference = win.document.createElement("canvas");
            reference.width = animation.width;
            reference.height = animation.height;
            const refCtx = reference.getContext("2d");
            refCtx.drawImage(animation.cachedFrame, 0, 0, animation.width, animation.height);
            const expected = Array.from(refCtx.getImageData(40, 40, 1, 1).data);
            expect(expected[0]).to.be.greaterThan(0);
            expect(expected[3]).to.equal(255);
            const overlay = Array.from(turtle.ctx.getImageData(400, 300, 1, 1).data);
            expect(overlay).to.deep.equal(expected);
            activity.stage.update();
            const point = turtle.penstrokes.localToGlobal(400, 300);
            const pixel = activity.canvas
                .getContext("2d")
                .getImageData(Math.round(point.x), Math.round(point.y), 1, 1).data;
            // Stage scaling can round the red channel by one level.
            expect(pixel[0]).to.be.closeTo(overlay[0], 1);
            expect(Array.from(pixel.slice(1))).to.deep.equal(overlay.slice(1));
        };
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            cy.window().then(win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                activity.blocks.hideBlocks();
                turtle.container.visible = false;
                turtle.penstrokes.image = turtle.canvas;
                turtle.container.x = 400;
                turtle.container.y = 300;
                turtle.orientation = 0;
                return turtle.doShowImage(80, `data:image/gif;base64,${data}`);
            });
            cy.window().should(assertPresentedFrame);
            cy.window().then(win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const animation = activity.gifAnimator.animations.get(turtle._activeGifId);
                turtle.ctx.fillStyle = "#0000ff";
                turtle.ctx.fillRect(395, 295, 10, 10);
                expect(Array.from(turtle.ctx.getImageData(400, 300, 1, 1).data)).to.deep.equal([
                    0, 0, 255, 255
                ]);
                previousFrameTime = animation.lastFrameTime;
            });
            cy.window().should(win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const animation = activity.gifAnimator.animations.get(turtle._activeGifId);
                expect(animation.lastFrameTime).to.be.greaterThan(previousFrameTime);
                assertPresentedFrame(win);
            });
            cy.window().then(win =>
                win.ActivityContext.getActivity().turtles.getTurtle(0).painter.doClearMedia()
            );
        });
    });

    it("redraws the current GIF frame after a same-size canvas reset", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                turtle.container.x = 400;
                turtle.container.y = 300;
                ctx.fillStyle = "#00ff00";
                ctx.fillRect(360, 270, 80, 60);
                await turtle.doShowImage(80, `data:image/gif;base64,${data}`);
                const animation = activity.gifAnimator.animations.get(turtle._activeGifId);
                win.cancelAnimationFrame(activity.gifAnimator.frameRequestId);
                activity.gifAnimator.isRunning = false;
                animation.gifPlayer.pause();
                activity.gifAnimator.renderFrame(animation);
                const expected = Array.from(ctx.getImageData(400, 300, 1, 1).data);
                const width = ctx.canvas.width;
                ctx.canvas.width = width;
                activity.gifAnimator.renderFrame(animation);
                expect(Array.from(ctx.getImageData(400, 300, 1, 1).data)).to.deep.equal(expected);
                activity.gifAnimator.updatePosition(turtle._activeGifId, 600, 300, 0);
                expect(Array.from(ctx.getImageData(400, 300, 1, 1).data)).to.deep.equal([
                    0, 0, 0, 0
                ]);
                turtle.painter.doClearMedia();
                expect(Array.from(ctx.getImageData(400, 300, 1, 1).data)).to.deep.equal([
                    0, 0, 0, 0
                ]);
            });
        });
    });
    it("does not restore artwork cleared while a GIF is loading", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const animator = activity.gifAnimator;
                const ctx = turtle.ctx;
                ctx.fillStyle = "rgba(0, 255, 0, 0.5)";
                ctx.fillRect(350, 250, 120, 100);
                const loading = animator.createAnimation(
                    `data:image/gif;base64,${data}`,
                    turtle.canvas,
                    400,
                    300,
                    80,
                    80,
                    0
                );
                turtle.painter.doClear(true, true, false);
                expect(Array.from(ctx.getImageData(350, 250, 1, 1).data)).to.deep.equal([
                    0, 0, 0, 0
                ]);
                const id = await loading;
                expect(id).to.be.a("string");
                win.cancelAnimationFrame(animator.frameRequestId);
                animator.isRunning = false;
                const animation = animator.animations.get(id);
                animation.gifPlayer.pause();
                animator.renderFrame(animation);
                animator.stopAnimation(id);
                expect(Array.from(ctx.getImageData(350, 250, 1, 1).data)).to.deep.equal([
                    0, 0, 0, 0
                ]);
            });
        });
    });

    it("restores translucent artwork after scrolling with overlapping GIFs", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                const animator = activity.gifAnimator;
                const clearSpy = Cypress.sinon.spy(turtle.painter, "doClear");
                turtle.painter.doPenUp();
                async function scroll(withGifs) {
                    animator.stopAll();
                    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
                    activity.turtles.canvas1 = null;
                    activity.turtles.c1ctx = null;
                    ctx.globalAlpha = 0.5;
                    ctx.fillStyle = "#00ff00";
                    ctx.fillRect(350, 250, 120, 100);
                    ctx.globalAlpha = 1;
                    const ids = [];
                    if (withGifs) {
                        for (const x of [400, 420]) {
                            const id = await animator.createAnimation(
                                `data:image/gif;base64,${data}`,
                                turtle.canvas,
                                x,
                                300,
                                80,
                                80,
                                0
                            );
                            ids.push(id);
                            win.cancelAnimationFrame(animator.frameRequestId);
                            animator.isRunning = false;
                        }
                        for (const id of ids) {
                            const animation = animator.animations.get(id);
                            animation.gifPlayer.pause();
                            animation.displayedFrame = 0;
                            animator.renderFrame(animation);
                        }
                    }
                    ctx.globalAlpha = 0.5;
                    ctx.fillStyle = "#0000ff";
                    ctx.fillRect(395, 295, 10, 10);
                    ctx.globalAlpha = 1;
                    turtle.painter.doScrollXY(40, 0);
                    for (const id of ids) animator.renderFrame(animator.animations.get(id));
                    for (const id of ids) animator.stopAnimation(id);
                    return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
                }
                for (let comparison = 0; comparison < 2; comparison++) {
                    const expected = await scroll(false);
                    const actual = await scroll(true);
                    expect(
                        clearSpy.callCount,
                        "unexpected turtle clears during comparison"
                    ).to.equal(0);
                    expectTranslucentPixels(actual, expected, ctx.canvas.width);
                }
                clearSpy.restore();
                expect(animator.getActiveCount()).to.equal(0);
            });
        });
    });
    it("restores transformed translucent strokes exactly after animation", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            // Ten asynchronous GIF lifecycles and full pixel assertions need more
            // than the default four-second command timeout in headless Cypress.
            cy.window().then({ timeout: 30000 }, async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                const reference = win.document.createElement("canvas");
                reference.width = ctx.canvas.width;
                reference.height = ctx.canvas.height;
                const expected = reference.getContext("2d");
                const base = c => {
                    c.globalAlpha = 0.5;
                    c.fillStyle = "#00ff00";
                    c.fillRect(360, 270, 80, 60);
                };
                const stroke = (c, y) => {
                    c.globalAlpha = 0.5;
                    c.lineWidth = 12;
                    c.strokeStyle = "#0000ff";
                    c.save();
                    c.translate(100, 0);
                    c.beginPath();
                    c.moveTo(280, y);
                    c.lineTo(320, y);
                    c.restore();
                    c.stroke();
                };
                base(ctx);
                base(expected);
                turtle.container.x = 400;
                turtle.container.y = 300;
                await turtle.doShowImage(80, `data:image/gif;base64,${data}`);
                const animation = activity.gifAnimator.animations.get(turtle._activeGifId);
                win.cancelAnimationFrame(activity.gifAnimator.frameRequestId);
                activity.gifAnimator.isRunning = false;
                animation.gifPlayer.pause();
                animation.displayedFrame = 0;
                activity.gifAnimator.renderFrame(animation);
                stroke(ctx, 295);
                stroke(expected, 295);
                activity.gifAnimator.renderFrame(animation);
                stroke(ctx, 305);
                stroke(expected, 305);
                activity.gifAnimator.stopAnimation(turtle._activeGifId);
                const restored = ctx.getImageData(350, 260, 100, 80).data;
                expectTranslucentPixels(
                    restored,
                    expected.getImageData(350, 260, 100, 80).data,
                    100
                );
                // A bounded comparison alone could hide repeated one-level drift.
                // Repeated movement and removal must reproduce the same pixels exactly.
                for (let cycle = 0; cycle < 10; cycle++) {
                    Cypress.log({ name: "GIF stability cycle", message: `${cycle + 1}/10` });
                    const id = await activity.gifAnimator.createAnimation(
                        `data:image/gif;base64,${data}`,
                        turtle.canvas,
                        400,
                        300,
                        80,
                        80,
                        0
                    );
                    expect(id).to.be.a("string");
                    win.cancelAnimationFrame(activity.gifAnimator.frameRequestId);
                    activity.gifAnimator.isRunning = false;
                    const next = activity.gifAnimator.animations.get(id);
                    next.gifPlayer.pause();
                    next.displayedFrame = 0;
                    activity.gifAnimator.renderFrame(next);
                    activity.gifAnimator.updatePosition(id, 450, 300, 0);
                    activity.gifAnimator.stopAnimation(id);
                    expect(Array.from(ctx.getImageData(350, 260, 100, 80).data)).to.deep.equal(
                        Array.from(restored)
                    );
                }
            });
        });
    });
    it("does not bake a transient GIF into scrolled pen artwork", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                async function scroll(withGif) {
                    turtle.painter.doClearMedia();
                    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
                    activity.turtles.canvas1 = null;
                    activity.turtles.c1ctx = null;
                    turtle.painter.doPenUp();
                    ctx.fillStyle = "#00ff00";
                    ctx.fillRect(370, 270, 60, 60);
                    turtle.container.x = 400;
                    turtle.container.y = 300;
                    if (withGif) {
                        await turtle.doShowImage(80, `data:image/gif;base64,${data}`);
                        activity.gifAnimator.renderFrame(
                            activity.gifAnimator.animations.get(turtle._activeGifId)
                        );
                    }
                    turtle.painter.doScrollXY(40, 0);
                    if (withGif) {
                        activity.gifAnimator.stopAnimation(turtle._activeGifId);
                    }
                    return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
                }
                const baseline = await scroll(false);
                const actual = await scroll(true);
                let mismatches = 0;
                for (let i = 0; i < actual.length; i++) {
                    if (baseline[i] !== actual[i]) mismatches++;
                }
                expect(mismatches).to.equal(0);
                turtle.painter.doClearMedia();
            });
        });
    });

    it("keeps overlapping artwork while preserving frame and stroke order", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading(), "project loading").to.equal(false);
                expect(activity.keyboardEnableFlag, "startup project clear completed").to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                const stageCtx = activity.canvas.getContext("2d");
                const stagePixel = () => {
                    activity.stage.update();
                    const point = turtle.penstrokes.localToGlobal(400, 300);
                    return Array.from(
                        stageCtx.getImageData(Math.round(point.x), Math.round(point.y), 1, 1).data
                    );
                };
                activity.blocks.hideBlocks();
                turtle.container.visible = false;
                turtle.penstrokes.image = turtle.canvas;
                turtle.container.x = 400;
                turtle.container.y = 300;
                turtle.orientation = 0;
                ctx.fillStyle = "#00ff00";
                ctx.fillRect(360, 270, 80, 60);
                expect(stagePixel()).to.deep.equal([0, 255, 0, 255]);
                await turtle.doShowImage(80, `data:image/gif;base64,${data}`);
                const animation = activity.gifAnimator.animations.get(turtle._activeGifId);
                win.cancelAnimationFrame(activity.gifAnimator.frameRequestId);
                activity.gifAnimator.isRunning = false;
                animation.gifPlayer.pause();
                animation.displayedFrame = 0;
                activity.gifAnimator.renderFrame(animation);
                const reference = win.document.createElement("canvas");
                reference.width = 80;
                reference.height = 80;
                const referenceCtx = reference.getContext("2d");
                referenceCtx.drawImage(animation.cachedFrame, 0, 0, 80, 80);
                const expected = Array.from(referenceCtx.getImageData(40, 40, 1, 1).data);
                expect(expected[3]).to.equal(255);
                const expectStageFrame = () => {
                    const pixel = stagePixel();
                    expect(pixel[0]).to.be.closeTo(expected[0], 1);
                    expect(pixel.slice(1)).to.deep.equal(expected.slice(1));
                };
                expectStageFrame();
                // PNG export, Planet previews and pixel sensors read this canvas.
                expect(Array.from(ctx.getImageData(400, 300, 1, 1).data)).to.deep.equal(expected);

                ctx.fillStyle = "#0000ff";
                ctx.fillRect(395, 295, 10, 10);
                expect(stagePixel()).to.deep.equal([0, 0, 255, 255]);
                activity.gifAnimator.renderFrame(animation);
                expectStageFrame();

                turtle.container.x = 600;
                turtle._updateMediaPositions();
                expect(stagePixel()).to.deep.equal([0, 0, 255, 255]);
                turtle.painter.doClearMedia();
            });
        });
    });

    it("preserves newer pen marks when moving a cached frame", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.blocks.isLoading()).to.equal(false);
                expect(activity.keyboardEnableFlag).to.equal(1);
            });
            cy.window().then(async win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                const ctx = turtle.ctx;
                ctx.clearRect(0, 0, turtle.canvas.width, turtle.canvas.height);
                turtle.container.x = 300;
                turtle.container.y = 300;
                turtle.orientation = 0;
                await turtle.doShowImage(80, `data:image/gif;base64,${data}`);
                const animator = activity.gifAnimator;
                const animation = animator.animations.get(turtle._activeGifId);
                win.cancelAnimationFrame(animator.frameRequestId);
                animator.isRunning = false;
                animation.gifPlayer.pause();
                animation.displayedFrame = 0;
                animator.renderFrame(animation);
                ctx.fillStyle = "#0000ff";
                ctx.fillRect(395, 295, 10, 10);
                animator.updatePosition(turtle._activeGifId, 400, 300, 0);
                expect(Array.from(ctx.getImageData(400, 300, 1, 1).data)).to.deep.equal([
                    0, 0, 255, 255
                ]);
                expect(Array.from(ctx.getImageData(300, 300, 1, 1).data)[3]).to.equal(0);
                animator.renderFrame(animation);
                expect(Array.from(ctx.getImageData(400, 300, 1, 1).data)).not.to.deep.equal([
                    0, 0, 255, 255
                ]);
                animator.stopAnimation(turtle._activeGifId);
                expect(Array.from(ctx.getImageData(400, 300, 1, 1).data)).to.deep.equal([
                    0, 0, 255, 255
                ]);
            });
        });
    });

    it("keeps existing pen pixels when an animated GIF moves", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.fixture("gif-pen-regression.gif", "base64").then(data => {
            cy.window().should(win => {
                const activity = win.ActivityContext && win.ActivityContext.getActivity();
                expect(
                    activity && activity.turtles && activity.turtles.getTurtleCount()
                ).to.be.greaterThan(0);
                expect(activity.gifAnimator).to.exist;
            });
            cy.window().then(win => {
                const activity = win.ActivityContext.getActivity();
                const turtle = activity.turtles.getTurtle(0);
                turtle.container.x = 400;
                turtle.container.y = 400;
                turtle.orientation = 90;
                turtle.painter.doPenDown();
                turtle.painter.doForward(40);
                const before = Array.from(turtle.ctx.getImageData(420, 400, 1, 1).data);
                expect(before[3]).to.equal(255);
                turtle.container.x = 50;
                turtle.container.y = 50;
                turtle.orientation = 0;
                return turtle.doShowImage(30, `data:image/gif;base64,${data}`).then(() => {
                    expect(activity.gifAnimator.getActiveCount()).to.equal(1);
                    turtle.container.x = 200;
                    turtle.container.y = 100;
                    turtle.orientation = 90;
                    turtle._updateMediaPositions();
                    return new Cypress.Promise(resolve =>
                        win.requestAnimationFrame(() => win.requestAnimationFrame(resolve))
                    ).then(() => {
                        expect(
                            Array.from(turtle.ctx.getImageData(420, 400, 1, 1).data)
                        ).to.deep.equal(before);
                        const animation = activity.gifAnimator.animations.get(turtle._activeGifId);
                        expect(animation.x).to.equal(200);
                        expect(animation.y).to.equal(100);
                        expect(animation.rotation).to.equal(90);
                        turtle.painter.doClearMedia();
                    });
                });
            });
        });
    });
});
