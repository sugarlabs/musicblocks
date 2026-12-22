/* global cy, describe, it, before, expect, Cypress */

const loadFixture = (file, merge = false) => {
    cy.get(merge ? "#mergeWithCurrentIcon" : "#load").click({ force: true });
    cy.get("#myOpenFile").selectFile(typeof file === "string" ? `cypress/fixtures/${file}` : file, {
        force: true
    });
    cy.get("#load-container", { timeout: 30000 }).should("not.be.visible");
};

const savedTunings = project =>
    project
        .filter(b => Array.isArray(b[1]) && b[1][0] === "temperament1")
        .map(b => [b[1][1].customName, b[1][1].customTemperamentNotes.pitchNumber]);

const waitForTemperaments = count => {
    cy.window({ timeout: 30000 }).should(win => {
        const { blocks } = win.ActivityContext.getActivity();
        expect(blocks._loadCounter).to.equal(0);
        expect(blocks.blockList.filter(b => b.name === "temperament1" && !b.trash)).to.have.length(
            count
        );
    });
};

describe("Merging projects with custom temperaments", () => {
    before(() => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.reload();
        cy.waitForAppReady();
        cy.get("body").then($body => {
            const closeButtons = $body.find(".windowFrame .wftButton.close");
            if (closeButtons.length) {
                cy.wrap(closeButtons).click({ multiple: true, force: true });
            }
        });
    });

    it("keeps the tuning of the current project", () => {
        loadFixture("temperament-merge-a.tb");
        waitForTemperaments(1);
        loadFixture("temperament-merge-b.tb", true);
        waitForTemperaments(2);

        cy.window().then(win => {
            const activity = win.ActivityContext.getActivity();
            const { blockList } = activity.blocks;
            const argsOf = blockName =>
                blockList
                    .filter(b => b.name === blockName && !b.trash)
                    .map(b => blockList[b.connections[1]]);
            const namesOf = blockName => argsOf(blockName).map(arg => arg.value);

            expect(namesOf("temperament1")).to.deep.equal(["custom", "custom1"]);
            expect(namesOf("settemperament")).to.deep.equal(["custom", "custom1"]);
            expect(argsOf("settemperament").map(arg => arg.text.text)).to.deep.equal([
                "custom",
                "custom1"
            ]);
            expect(win.getTemperament("custom").pitchNumber).to.equal(6);
            expect(win.getTemperament("custom1").pitchNumber).to.equal(10);

            expect(savedTunings(JSON.parse(activity.prepareExport()))).to.deep.equal([
                ["custom", 6],
                ["custom1", 10]
            ]);

            cy.spy(activity.logo.synth, "getCustomFrequency").as("frequency");
        });

        cy.get("#play").click();
        cy.get("@frequency", { timeout: 20000 }).should(spy => {
            expect(spy).to.have.been.calledWith("E4", "custom");
            expect(spy.returnValues[0]).to.be.closeTo(329.63, 0.01);
        });
        cy.get("#stop").click({ force: true });
    });

    it("keeps both tunings after saving and reopening a merged definition without a label", () => {
        cy.window().then(win => win.deleteTemperamentFromList("custom1"));
        loadFixture("temperament-merge-a.tb");
        waitForTemperaments(1);
        loadFixture("temperament-merge-c.tb", true);
        waitForTemperaments(2);

        cy.window().then(win => {
            const saved = JSON.parse(win.ActivityContext.getActivity().prepareExport());
            expect(savedTunings(saved)).to.deep.equal([
                ["custom", 6],
                ["custom1", 10]
            ]);

            win.deleteTemperamentFromList("custom");
            win.deleteTemperamentFromList("custom1");
            loadFixture({
                contents: Cypress.Buffer.from(JSON.stringify(saved)),
                fileName: "saved.tb"
            });
        });

        cy.window({ timeout: 30000 }).should(win => {
            expect(win.getTemperament("custom")?.pitchNumber).to.equal(6);
            expect(win.getTemperament("custom1")?.pitchNumber).to.equal(10);
        });
    });
});
