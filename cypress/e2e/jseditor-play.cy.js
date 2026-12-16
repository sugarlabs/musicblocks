/* global cy, beforeEach, describe, it, expect */

const liveBlockNames = win =>
    win.ActivityContext.getActivity()
        .blocks.blockList.filter(block => block && !block.trash)
        .map(block => block.name)
        .sort();

const waitForBlocks = check =>
    cy.window({ timeout: 60000 }).should(win => {
        const { blocks } = win.ActivityContext.getActivity();
        expect(blocks.isLoading()).to.eq(false);
        check(liveBlockNames(win));
    });

const loadFixtureProject = fixtureName => {
    cy.get("#load").click();
    cy.get("#myOpenFile").selectFile(`cypress/fixtures/${fixtureName}`, { force: true });
    cy.get("#load-container").should("be.visible");
    cy.get("#load-container", { timeout: 30000 }).should("not.be.visible");
};

const openJavaScriptEditor = () => {
    cy.get("#toggleAuxBtn").click();
    cy.get("#advancedMode").click();
    cy.get("#toggleJavaScriptIcon").should("be.visible").click();
    cy.get(".windowFrame .wftTitle", { timeout: 15000 }).should(
        "contain.text",
        "JavaScript Editor"
    );
};

const editCode = (from, to) =>
    cy.get("#editor_container .editor").then($code => {
        const code = $code[0];
        code.textContent = code.textContent.replace(from, to);
        code.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    });

const liveSolfege = win =>
    win.ActivityContext.getActivity()
        .blocks.blockList.filter(block => block && !block.trash && block.name === "solfege")
        .map(block => block.value)
        .sort();

const savedProjects = win =>
    Object.keys(win.localStorage)
        .filter(key => /^SESSION(?!_TIMESTAMP|IMAGE)/.test(key))
        .map(key => win.localStorage.getItem(key))
        .join();

const pressEditorPlay = () =>
    cy.get(".windowFrame .wfbWidget span.material-icons").contains("play_arrow").click();

describe("JavaScript editor Play", () => {
    beforeEach(() => {
        cy.visit("http://127.0.0.1:3000");
        cy.clearLocalStorage();
        cy.visit("http://127.0.0.1:3000");
        cy.waitForAppReady();
        cy.get("body").then($body => {
            const closeButtons = $body.find(".windowFrame .wftButton.close");
            if (closeButtons.length) {
                cy.wrap(closeButtons).click({ multiple: true, force: true });
            }
        });
    });

    it("keeps a stack with blocks JavaScript can't express", () => {
        loadFixtureProject("jseditor-duplicate-notes.tb");
        waitForBlocks(names => expect(names).to.include("duplicatenotes"));

        let before;
        cy.window().then(win => {
            before = liveBlockNames(win);
        });

        openJavaScriptEditor();
        cy.get("#editorConsole").should("contain.text", "duplicatenotes");
        pressEditorPlay();
        cy.get("#editorConsole")
            .should("contain.text", "No valid blocks could be generated")
            .and("contain.text", "duplicatenotes");

        cy.window().then(win => expect(liveBlockNames(win)).to.deep.eq(before));
        cy.reload();
        cy.waitForAppReady();
        waitForBlocks(names => expect(names).to.deep.eq(before));
    });

    it("replaces the code's stacks and leaves the phrase maker alone", () => {
        loadFixtureProject("jseditor-phrase-maker.tb");
        waitForBlocks(names => expect(names).to.include("matrix"));

        openJavaScriptEditor();
        pressEditorPlay();
        cy.get("#editorConsole", { timeout: 20000 }).should(
            "contain.text",
            "Code executed successfully!"
        );
        editCode('"sol"', '"la"');
        pressEditorPlay();
        cy.get("#editorConsole", { timeout: 20000 }).should(
            "contain.text",
            "Code executed successfully!"
        );

        const check = names => {
            expect(names.filter(name => name === "start")).to.have.length(1);
            expect(names).to.include.members(["matrix", "rhythm2", "hiddennoflow"]);
        };
        const checkEdit = win => expect(liveSolfege(win)).to.deep.eq(["la", "mi"]);
        waitForBlocks(check);
        cy.window().then(checkEdit);
        cy.window({ timeout: 30000 }).should(win =>
            expect(savedProjects(win)).to.contain('{"value":"la"}')
        );
        cy.reload();
        cy.waitForAppReady();
        waitForBlocks(check);
        cy.window().then(checkEdit);
    });
});
