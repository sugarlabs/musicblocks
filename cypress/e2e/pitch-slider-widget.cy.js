/* global cy, beforeEach, afterEach, describe, expect, it */

/**
 * Cypress E2E regression tests for Pitch Slider fractional hertz precision.
 *
 * Exercises the real native <input type="range"> element in Chromium/Electron:
 *  1. Stepping up by one semitone from 440 Hz preserves ~466.164 Hz (not snapped
 *     to integer 466 Hz) and saves a hertz block with that fractional value.
 *  2. Opening with a fractional starting pitch (466.16 Hz), stepping away, and
 *     clicking Reset restores 466.16 Hz without integer truncation.
 */

const PITCH_SLIDER_DIALOG = '[role="dialog"][aria-label="pitch slider"]';

const openPitchSliderWithHz = hz => {
    cy.window({ timeout: 30000 }).then(win => {
        const activity = win.ActivityContext.getActivity();
        activity.blocks.loadNewBlocks([
            [0, "start", 80, 80, [null, 1, null]],
            [1, "pitchslider", 0, 0, [0, 2, null]],
            [2, "hertz", 0, 0, [1, 3, null]],
            [3, ["number", { value: hz }], 0, 0, [2]]
        ]);
    });

    cy.get("#play").click({ force: true });
    cy.get(PITCH_SLIDER_DIALOG, { timeout: 15000 }).should("be.visible");
};

describe("Pitch Slider widget fractional hertz", () => {
    beforeEach(() => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.reload();
        cy.waitForAppReady();

        cy.get("body").then($body => {
            const closeButtons = $body.find(".windowFrame .wftButton.close");
            if (closeButtons.length) {
                cy.wrap(closeButtons).each($btn => {
                    cy.wrap($btn).click({ force: true });
                });
            }
        });
    });

    afterEach(() => {
        cy.get("body").then($body => {
            if ($body.find("#stop").length) {
                cy.get("#stop").click({ force: true });
            }
        });
    });

    it("preserves fractional hertz when stepping up from 440 Hz and saving", () => {
        openPitchSliderWithHz(440);

        const expectedHz = 440 * Math.pow(2, 1 / 12);
        cy.get(`${PITCH_SLIDER_DIALOG} input.pitchSlider`)
            .should("have.attr", "step", "any")
            .and("have.value", "440");

        cy.get(`${PITCH_SLIDER_DIALOG} button[title="Move up"]`).click();

        cy.get(`${PITCH_SLIDER_DIALOG} input.pitchSlider`).should($input => {
            expect(parseFloat($input.val())).to.be.closeTo(expectedHz, 1e-3);
        });

        cy.get(`${PITCH_SLIDER_DIALOG} button[title="Save"]`).click();

        cy.window().should(win => {
            const { blocks } = win.ActivityContext.getActivity();
            const hertzBlocks = blocks.blockList.filter(b => b && !b.trash && b.name === "hertz");
            const savedValues = hertzBlocks.map(b => {
                const argIdx = b.connections[1];
                return argIdx !== null ? blocks.blockList[argIdx].value : null;
            });
            expect(savedValues.some(v => Math.abs(Number(v) - expectedHz) < 1e-3)).to.be.true;
        });
    });

    it("preserves fractional starting pitch and restores it on Reset", () => {
        openPitchSliderWithHz(466.16);

        cy.get(`${PITCH_SLIDER_DIALOG} input.pitchSlider`).should($input => {
            expect(parseFloat($input.val())).to.be.closeTo(466.16, 1e-3);
        });

        cy.get(`${PITCH_SLIDER_DIALOG} button[title="Move up"]`).click();
        cy.get(`${PITCH_SLIDER_DIALOG} input.pitchSlider`).should($input => {
            expect(parseFloat($input.val())).to.be.greaterThan(480);
        });

        cy.get(`${PITCH_SLIDER_DIALOG} button[title="Reset"]`).click();
        cy.get(`${PITCH_SLIDER_DIALOG} input.pitchSlider`).should($input => {
            expect(parseFloat($input.val())).to.be.closeTo(466.16, 1e-3);
        });
    });
});
