/* global cy, beforeEach, describe, it, expect */

/**
 * Cypress E2E test suite for the Harmonic Series Explorer widget (RFC #11265 Phase 1).
 *
 * Loads a minimal `start -> harmonicexplorer` stack directly on the live app,
 * triggering real RequireJS lazy loading of all four modules
 * (HarmonicExplorerMath, HarmonicExplorerAudio, HarmonicExplorerSave, harmonicexplorer),
 * real `widgetWindows.windowFor()` + `getWidgetBody()` mounting, user interactions
 * (Play, Sweep, Stop, Mute, Solo, Advanced panel, preset switching, stretched β),
 * real `Save as Stack` insertion onto the canvas, and clean close/re-open lifecycle.
 */

describe("Harmonic Series Explorer widget (RFC #11265)", () => {
    beforeEach(() => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
    });

    it("lazy-loads via HarmonicExplorerBlock, exercises all controls, saves exact-Hz stack, and closes cleanly", () => {
        cy.window().then(win => {
            const activity = win.ActivityContext.getActivity();
            expect(
                activity.blocks.protoBlockDict,
                "harmonicexplorer block is registered"
            ).to.have.property("harmonicexplorer");

            // Real 3-slot start block -> harmonicexplorer clamp -> vspace + hiddennoflow
            const testProject = [
                [0, "start", 220, 120, [null, 1, null]],
                [1, "harmonicexplorer", 0, 0, [0, 2, 3]],
                [2, "vspace", 0, 0, [1, null]],
                [3, "hiddennoflow", 0, 0, [1, null]]
            ];

            return new Promise(resolve => {
                const loadAfterTrash = () => {
                    activity.stage.removeEventListener("trashsignal", loadAfterTrash);
                    win.pubsub.once("finishedLoading", () => {
                        const start = activity.blocks.blockList.find(
                            b => b && !b.trash && b.name === "start"
                        );
                        if (start) {
                            activity.blocks.adjustDocks(start.blockIndex, true);
                        }
                        activity.refreshCanvas();
                        resolve();
                    });
                    activity.blocks.loadNewBlocks(testProject);
                };
                activity.stage.addEventListener("trashsignal", loadAfterTrash);
                activity.sendAllToTrash(false, true);
            });
        });

        cy.get("#play")
            .should($button => expect($button[0].onclick, "Play is ready").to.be.a("function"))
            .click({ force: true });

        // Real floating window mounts via getWidgetBody() with calm 8-partial starter view
        cy.get('.windowFrame[aria-label="harmonic explorer"]', { timeout: 30000 }).should(
            "be.visible"
        );
        cy.get(".harmonic-explorer__row").should("have.length", 8);
        cy.get(".harmonic-explorer__temperament").should("contain.text", "Cents vs:");
        cy.get(".harmonic-explorer__advanced").should("not.be.visible");
        cy.get(".harmonic-explorer__partial").eq(2).should("contain.text", "3:2");

        // Audition controls: Play, Sweep, Stop, partial row click, Mute & Solo toggles
        cy.contains(".harmonic-explorer__toolbar button", "Play").click();
        cy.get(".harmonic-explorer__status").should("contain.text", "Playing harmonic series");
        cy.contains(".harmonic-explorer__toolbar button", "Sweep").click();
        cy.get(".harmonic-explorer__status").should("contain.text", "Sweeping partials");
        cy.contains(".harmonic-explorer__toolbar button", "Stop").click();
        cy.get(".harmonic-explorer__status").should("contain.text", "Stopped");

        cy.get(".harmonic-explorer__partial").eq(0).click();
        cy.get(".harmonic-explorer__status").should("contain.text", "Playing partial #1");

        cy.get(".harmonic-explorer__row").eq(0).contains("button", "Mute").click();
        cy.get(".harmonic-explorer__row")
            .eq(0)
            .contains("button", "Mute")
            .should("have.attr", "aria-pressed", "true");
        cy.get(".harmonic-explorer__row").eq(1).contains("button", "Solo").click();
        cy.get(".harmonic-explorer__row")
            .eq(1)
            .contains("button", "Solo")
            .should("have.attr", "aria-pressed", "true");

        // Advanced panel: stretched-piano removes fabricated "3:2", bell disables Partials input
        cy.contains(".harmonic-explorer__toolbar button", "Advanced")
            .click()
            .should("have.attr", "aria-pressed", "true");
        cy.get(".harmonic-explorer__advanced").should("be.visible");

        cy.get('select[aria-label="Preset"]')
            .should("be.visible")
            .and($el =>
                expect(
                    $el[0].getBoundingClientRect().width,
                    "Preset select width"
                ).to.be.greaterThan(80)
            )
            .select("bell");
        cy.get('input[aria-label="Partials"]').should("be.disabled");

        cy.get('select[aria-label="Preset"]').select("stretched-piano");
        cy.get('input[aria-label="Partials"]').should("not.be.disabled");
        cy.get(".harmonic-explorer__partial").eq(2).should("not.contain.text", "3:2");
        cy.get(".harmonic-explorer__partial").eq(2).should("contain.text", "×");

        // Save as Stack inserts exact-Hz hertz blocks onto the real canvas
        cy.contains(".harmonic-explorer__toolbar button", "Save as Stack").click();
        cy.get(".harmonic-explorer__status").should(
            "contain.text",
            "Saved exact frequencies stack"
        );

        cy.window().then(win => {
            const activity = win.ActivityContext.getActivity();
            const hertzBlocks = activity.blocks.blockList.filter(blk => blk.name === "hertz");
            expect(hertzBlocks.length, "hertz blocks added to canvas").to.be.at.least(8);
        });

        // Close window cleanly and verify no stuck loading flag or error banner
        cy.get('.windowFrame[aria-label="harmonic explorer"] .wftButton.close').click();
        cy.get('.windowFrame[aria-label="harmonic explorer"]').should("not.exist");
        cy.get("#errorText").should("not.be.visible");

        cy.window().then(win => {
            const activity = win.ActivityContext.getActivity();
            expect(activity.logo.harmonicExplorerWidget).to.be.null;
            expect(activity.logo.insideHarmonicExplorer).to.be.false;
        });

        // Re-open works cleanly a second time
        cy.get("#play").click({ force: true });
        cy.get('.windowFrame[aria-label="harmonic explorer"]', { timeout: 15000 }).should(
            "be.visible"
        );
        cy.get(".harmonic-explorer__row").should("have.length", 8);
    });
});
