/* global cy, describe, it */

const liveNames = win =>
    win.ActivityContext.getActivity()
        .blocks.blockList.filter(block => block && !block.trash)
        .map(block => block.name);

const chorusStack = win => {
    const { blockList } = win.ActivityContext.getActivity().blocks;
    return blockList.find(
        block =>
            block && block.name === "action" && blockList[block.connections[1]].value === "chorus"
    );
};

const openProject = fixture => {
    let loaded = false;
    cy.window().then(win => {
        win.pubsub.once("finishedLoading", () => {
            loaded = true;
        });
    });
    cy.get("#load").click();
    cy.get("#myOpenFile").selectFile(`cypress/fixtures/${fixture}`, { force: true });
    cy.wrap(null, { timeout: 30000 }).should(() => {
        expect(loaded, fixture + " loaded").to.equal(true);
    });
    cy.window({ timeout: 30000 }).should(win => {
        expect(win.ActivityContext.getActivity().blocks.isLoading()).to.equal(false);
    });
};

describe("Undo after opening another project", () => {
    it("does not bring back blocks deleted in the previous project", () => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();

        openProject("undo-project-a.tb");
        cy.window().then(win => {
            const activity = win.ActivityContext.getActivity();
            const action = chorusStack(win);
            activity.blocks.activeBlock = action.blockIndex;
            win.piemenuBlockContext(action);
        });
        cy.get("#contextWheelDiv")
            .should("be.visible")
            .then($wheel => {
                const trash = [
                    ...$wheel[0].querySelectorAll("[id^='wheelnav-contextWheelDiv-slice-']")
                ].find(slice => slice.querySelector("title")?.textContent === "Move to trash");
                cy.wrap(trash).click({ force: true });
            });
        cy.window().should(win => {
            expect(chorusStack(win).trash).to.equal(true);
            expect(win.ActivityContext.getActivity().blocks.actionHistory).to.have.length(1);
        });

        openProject("undo-project-b.tb");
        let projectB;
        cy.window().then(win => {
            projectB = liveNames(win);
            expect(win.ActivityContext.getActivity().blocks.actionHistory).to.deep.equal([]);
        });

        cy.get("body").type("{ctrl}z");
        cy.get("body").type("{ctrl}y");
        cy.window().should(win => {
            const activity = win.ActivityContext.getActivity();
            expect(liveNames(win)).to.deep.equal(projectB);
            expect(chorusStack(win).trash).to.equal(true);
            expect(activity.prepareExport()).not.to.contain("chorus");
            expect(activity.blocks.trashStacks).to.include(chorusStack(win).blockIndex);
        });
    });
});
