const { escapeHTML, extractProjectDataFromHTML, parseProjectFileData } = require("../utils/utils");
const PlanetSaveInterface = require("../../planet/js/SaveInterface");

describe("extractProjectDataFromHTML", () => {
    it("extracts project data from valid HTML with id=codeBlock", () => {
        const html = '<div class="code" id="codeBlock">{"blocks":[]}</div>';
        const result = extractProjectDataFromHTML(html);
        expect(result).toBe('{"blocks":[]}');
    });

    it("extracts project data from valid HTML without id", () => {
        const html = '<div class="code">{"blocks":[]}</div>';
        const result = extractProjectDataFromHTML(html);
        expect(result).toBe('{"blocks":[]}');
    });

    it("returns null for HTML without any code div", () => {
        const html = "<html><body>hello world</body></html>";
        const result = extractProjectDataFromHTML(html);
        expect(result).toBeNull();
    });

    it("returns null for empty code div — prevents empty string reaching JSON.parse", () => {
        // matchResult[1] = "" (falsy) when div exists but has no content.
        // Empty string passed to JSON.parse() throws SyntaxError.
        const html = '<div class="code"></div>';
        const result = extractProjectDataFromHTML(html);
        expect(result).toBeNull();
    });

    it("returns null for HTML containing 'html' keyword but no code div", () => {
        // Simulates: file that passes includes("html") check but lacks project data.
        const html = "<!DOCTYPE html><html><head></head><body></body></html>";
        const result = extractProjectDataFromHTML(html);
        expect(result).toBeNull();
    });

    it("extracts multiline project data correctly", () => {
        // [\s\S] regex handles newlines inside the div
        const html = '<div class="code">{"blocks":[\n{"name":"start"}\n]}</div>';
        const result = extractProjectDataFromHTML(html);
        expect(result).toBe('{"blocks":[\n{"name":"start"}\n]}');
    });
});

describe("parseProjectFileData", () => {
    const project = [
        [0, "print", 0, 0, [null, 1, null]],
        [1, ["text", { value: "see https://example.org/lesson.html" }], 0, 0, [0]]
    ];

    it("parses a JSON project whose block values contain 'html'", () => {
        expect(parseProjectFileData(JSON.stringify(project))).toEqual(project);
    });

    it("parses project data from an HTML export", () => {
        const html =
            '<!DOCTYPE html><html><body><div class="code" id="codeBlock">' +
            escapeHTML(JSON.stringify(project)) +
            "</div></body></html>";
        expect(parseProjectFileData(html)).toEqual(project);
    });

    it("parses a project downloaded from the Planet with an apostrophe in it", () => {
        const withApostrophe = [
            [0, "print", 0, 0, [null, 1, null]],
            [1, ["text", { value: "Let's sing" }], 0, 0, [0]]
        ];
        const planet = new PlanetSaveInterface({ IsMusicBlocks: true });
        const html = planet.prepareHTML(
            "My song",
            JSON.stringify(withApostrophe),
            "",
            "A song",
            "1234"
        );
        expect(parseProjectFileData(html, "My song.html")).toEqual(withApostrophe);
    });

    it("returns null for HTML without project data", () => {
        expect(parseProjectFileData("<html><body>No project here</body></html>")).toBeNull();
    });

    it("throws for a file that is neither JSON nor HTML", () => {
        expect(() => parseProjectFileData("not a project")).toThrow(SyntaxError);
    });

    it("throws for non-JSON text that only mentions html", () => {
        expect(() => parseProjectFileData("broken project about html", "lesson.tb")).toThrow(
            SyntaxError
        );
    });

    it("throws for an HTML export whose code div holds malformed JSON", () => {
        const html =
            '<!DOCTYPE html><html><body><div class="code" id="codeBlock">not JSON</div></body></html>';
        expect(() => parseProjectFileData(html, "export.html")).toThrow(SyntaxError);
    });

    it("treats a .html file name as an HTML export", () => {
        expect(parseProjectFileData("<p>no project here</p>", "export.HTML")).toBeNull();
    });
});
