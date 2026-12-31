/* global cy, describe, it, before, expect */

/**
 * Keyboard pick-up and drop of workspace blocks (#9187).
 *
 * Loads a project with a clamp holding three notes and one note after the clamp, then drives
 * the hidden accessible block elements with real key presses:
 *   M            pick the block up
 *   arrow keys   choose a drop target
 *   Enter        drop it (the same blockMoved() path a mouse drop takes)
 *   Escape       cancel
 */

const getBlocks = win => win.ActivityContext.getActivity().blocks;

const byName = (win, name) =>
    getBlocks(win)
        .blockList.map((b, i) => ({ b, i }))
        .filter(({ b }) => b && !b.trash && b.name === name);

// Read from the live workspace so the test does not depend on block numbering.
const context = win => {
    const { blockList } = getBlocks(win);
    const clamp = byName(win, "duplicatenotes")[0].i;
    const last = byName(win, "newnote").slice(-1)[0].i;
    const bodySlot = blockList[clamp].connections.findIndex(
        (c, k) => k > 1 && c !== null && blockList[c] && blockList[c].name === "newnote"
    );
    return { clamp, last, bodySlot };
};

// Where every live block sits, so a test can tell that nothing moved.
const positions = win =>
    getBlocks(win)
        .blockList.map((b, i) => ({ i, b }))
        .filter(({ b }) => b && !b.trash && b.container)
        .map(({ i, b }) => ({ i, x: b.container.x, y: b.container.y }));

// The dock a block sits in: its parent and which of the parent's connections holds it.
const dockOf = (win, blk) => {
    const { blockList } = getBlocks(win);
    const parent = blockList[blk].connections[0];
    return { parent, slot: parent === null ? null : blockList[parent].connections.indexOf(blk) };
};

const pressOn = (blk, keys) =>
    cy.get(`#accessible-block-${blk}`).focus().type(keys, { force: true, delay: 30 });

describe("Keyboard block move", () => {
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

        cy.get("#load").click();
        cy.get("#myOpenFile").selectFile("cypress/fixtures/duplicate-notes-minimal.tb", {
            force: true
        });
        cy.get("#load-container", { timeout: 30000 }).should("not.be.visible");
        cy.window({ timeout: 30000 }).should(win => {
            expect(getBlocks(win)._loadCounter).to.equal(0);
            expect(byName(win, "duplicatenotes")).to.have.length(1);
        });
        // The accessible elements are created once the chunked loader has finished.
        cy.get("#accessibleBlocks > div", { timeout: 30000 }).should("have.length.greaterThan", 5);
    });

    it("puts every workspace block in the tab order and lets it take focus", () => {
        cy.get("#accessibleBlocks > div").each($el => {
            expect($el.attr("tabindex"), "tabindex").to.equal("0");
            expect($el.css("display"), "display").to.not.equal("none");
            expect($el.css("visibility"), "visibility").to.not.equal("hidden");
        });
        cy.get("#accessibleBlocks > div").first().focus();
        cy.window().should(win => {
            expect(win.document.activeElement.id).to.match(/^accessible-block-/);
        });
    });

    it("picks a block up with M and offers drop targets, ending with its own stack", () => {
        cy.window().then(win => cy.wrap(context(win)).as("ctx"));
        cy.get("@ctx").then(({ last }) => pressOn(last, "m"));
        cy.window().then(win => {
            const state = getBlocks(win)._keyboardMove;
            expect(state, "carrying state").to.be.an("object");
            expect(state.targets.length).to.be.greaterThan(2);
            expect(state.targets[state.targets.length - 1]).to.deep.equal({ ownStack: true });
        });
        cy.get("@ctx").then(({ last }) => pressOn(last, "{esc}"));
    });

    it("will not pick up Start, so the whole program cannot be pushed aside", () => {
        cy.window().then(win => {
            const start = byName(win, "start")[0].i;
            cy.wrap({
                start,
                where: positions(win),
                history: (getBlocks(win).actionHistory || []).length
            }).as("before");
        });
        cy.get("@before").then(({ start }) => pressOn(start, "m{enter}"));
        cy.get("@before").then(({ where, history }) =>
            cy.window().then(win => {
                const blocks = getBlocks(win);
                expect(blocks._keyboardMove, "no carrying state").to.not.be.ok;
                expect(positions(win), "no block moved").to.deep.equal(where);
                expect((blocks.actionHistory || []).length, "no undo step added").to.equal(history);
            })
        );
    });

    it("cancels with Escape and leaves every block where it was", () => {
        cy.window().then(win => {
            const { last } = context(win);
            cy.wrap({ last, dock: dockOf(win, last), where: positions(win) }).as("before");
        });
        cy.get("@before").then(({ last }) => pressOn(last, "m{downarrow}{downarrow}{esc}"));
        cy.get("@before").then(({ last, dock, where }) =>
            cy.window().then(win => {
                expect(getBlocks(win)._keyboardMove, "state cleared").to.not.be.ok;
                expect(dockOf(win, last), "still in its dock").to.deep.equal(dock);
                expect(positions(win), "no block moved").to.deep.equal(where);
            })
        );
    });

    it("drops the block into the clamp with Enter, then undoes it with Ctrl+Z", () => {
        cy.window().then(win => {
            const ctx = context(win);
            cy.wrap({ ...ctx, original: dockOf(win, ctx.last) }).as("ctx");
        });
        cy.get("@ctx").then(({ last }) => pressOn(last, "m"));

        cy.window().then(win => {
            const { clamp, bodySlot } = context(win);
            const want = getBlocks(win)._keyboardMove.targets.findIndex(
                t => !t.ownStack && t.targetBlock === clamp && t.connectionIndex === bodySlot
            );
            expect(want, "the clamp body is offered as a target").to.be.greaterThan(-1);
            cy.wrap(want).as("want");
        });
        cy.get("@ctx").then(({ last }) =>
            cy.get("@want").then(want => {
                for (let k = 0; k < want; k++) {
                    pressOn(last, "{downarrow}");
                }
            })
        );
        cy.get("@ctx").then(({ last }) => pressOn(last, "{enter}"));

        cy.get("@ctx").then(({ clamp, last, bodySlot }) =>
            cy.window().should(win => {
                const { blockList } = getBlocks(win);
                expect(blockList[last].connections[0], "parent is the clamp").to.equal(clamp);
                expect(blockList[clamp].connections[bodySlot], "clamp body holds it").to.equal(
                    last
                );
            })
        );
        cy.get("@ctx").then(({ last }) =>
            cy.window().should(win => {
                expect(win.document.activeElement.id, "focus returns to the moved block").to.equal(
                    `accessible-block-${last}`
                );
            })
        );

        cy.get("body").type("{ctrl}z", { delay: 30 });
        cy.get("@ctx").then(({ last, original }) =>
            cy.window().should(win => {
                expect(dockOf(win, last), "back in its original dock").to.deep.equal(original);
                expect(
                    getBlocks(win).blockList[original.parent].connections[original.slot]
                ).to.equal(last);
            })
        );
    });
});
