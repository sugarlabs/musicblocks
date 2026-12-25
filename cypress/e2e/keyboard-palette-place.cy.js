/* global cy, describe, it, before, expect */

/**
 * Adding a block from the palette with the keyboard (#10768).
 *
 * Loads a project, focuses the last note of the main stack, then drives the palette with real
 * key presses: the new block is attached below that stack and the user is told where it went.
 */

const getBlocks = win => win.ActivityContext.getActivity().blocks;

const liveCount = win => getBlocks(win).blockList.filter(b => b && !b.trash).length;

const byName = (win, name) =>
    getBlocks(win)
        .blockList.map((b, i) => ({ b, i }))
        .filter(({ b }) => b && !b.trash && b.name === name);

describe("Keyboard palette placement", () => {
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
        cy.get("#accessibleBlocks > div", { timeout: 30000 }).should("have.length.greaterThan", 5);
    });

    it("adds a block below the stack the user was in, and undo removes it", () => {
        cy.window().then(win => {
            const last = byName(win, "newnote").slice(-1)[0].i;
            cy.wrap({
                last,
                before: liveCount(win),
                known: getBlocks(win).blockList.length
            }).as("ctx");
        });

        // Be "in" the stack: focus its last note.
        cy.get("@ctx").then(({ last }) => cy.get(`#accessible-block-${last}`).focus());

        // Down to the first block category, right into its blocks, then add the first one.
        cy.get("#palette").focus().type("{downarrow}{downarrow}{rightarrow}{enter}", {
            force: true,
            delay: 60
        });

        cy.get("@ctx").then(({ last, before, known }) =>
            cy.window({ timeout: 10000 }).should(win => {
                const { blockList } = getBlocks(win);
                expect(liveCount(win), "blocks were added").to.be.greaterThan(before);
                // The new stack hangs from the end of the last note's stack. That is the note
                // itself or the hidden connector that closes it.
                const closes = i => {
                    const parent = blockList[i];
                    return (
                        parent &&
                        (i === last || (parent.name === "hidden" && parent.connections[0] === last))
                    );
                };
                const joined = blockList
                    .map((b, i) => ({ b, i }))
                    .filter(({ b, i }) => i >= known && b && !b.trash && closes(b.connections[0]));
                expect(joined, "the new block is attached below the last note").to.have.length(1);
                const parent = blockList[joined[0].b.connections[0]];
                expect(parent.connections[parent.connections.length - 1]).to.equal(joined[0].i);
            })
        );

        // The user is told where the block went and focus moves to it.
        cy.get("#mbA11yLiveRegion", { timeout: 10000 }).should($region => {
            expect($region.text()).to.match(/^Added .+, after .+/);
        });
        cy.focused({ timeout: 10000 }).should($el => {
            expect($el.attr("id")).to.match(/^accessible-block-[0-9]+$/);
        });

        cy.get("@ctx").then(({ before }) => {
            cy.get("body").type("{ctrl}z", { delay: 30 });
            cy.window().should(win => {
                expect(liveCount(win), "undo removed the new block").to.equal(before);
            });
        });
    });
});
