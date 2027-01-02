/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const { escapeHTML, isSafeUrl } = require("../../utils/utils");
global.escapeHTML = escapeHTML;
global.isSafeUrl = isSafeUrl;
global._ = text => text;
global.ManagedTimer = require("../../utils/ManagedTimer.js");
global.DOMPurify = require("../../../lib/purify.min.js");

global.ReflectionLifecycle = require("../ReflectionLifecycle.js");
global.ReflectionWindow = require("../ReflectionWindow.js");
global.ReflectionChatLog = require("../ReflectionChatLog.js");
global.ReflectionSession = require("../ReflectionSession.js");
global.ReflectionBackend = require("../ReflectionBackend.js");
global.ReflectionReport = require("../ReflectionReport.js");
global.ReflectionMarkdown = require("../ReflectionMarkdown.js");
const ReflectionMatrix = require("../reflection.js");
global.ReflectionMatrix = ReflectionMatrix;

const ReflectionMarkdown = global.ReflectionMarkdown;
const METHODS = ["sanitizeHTML", "isUnsafeUrl", "mdToHTML"];

describe("ReflectionMarkdown", () => {
    let reflection;

    // The HTML as a detached element, to query.
    const parse = html => {
        const div = document.createElement("div");
        div.innerHTML = html;
        return div;
    };

    beforeEach(() => {
        reflection = new ReflectionMatrix();
    });

    test("holds exactly the Markdown methods", () => {
        const names = Object.getOwnPropertyNames(ReflectionMarkdown.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts each method on the widget", () => {
        for (const name of METHODS) {
            expect(ReflectionMatrix.prototype[name]).toBe(ReflectionMarkdown.prototype[name]);
        }
    });

    describe("mdToHTML", () => {
        test("turns each heading level into its tag", () => {
            const doc = parse(
                reflection.mdToHTML("# One\n## Two\n### Three\n#### Four\n##### Five\n###### Six")
            );

            expect(
                ["h1", "h2", "h3", "h4", "h5", "h6"].map(t => doc.querySelector(t).textContent)
            ).toEqual(["One", "Two", "Three", "Four", "Five", "Six"]);
        });

        test("turns bold and italic marks into tags", () => {
            const doc = parse(reflection.mdToHTML("**strong** and *soft*"));

            expect(doc.querySelector("b").textContent).toBe("strong");
            expect(doc.querySelector("i").textContent).toBe("soft");
        });

        test("turns new lines into line breaks", () => {
            expect(
                parse(reflection.mdToHTML("one\ntwo\nthree")).querySelectorAll("br")
            ).toHaveLength(2);
        });

        test("makes a safe link open in a new tab", () => {
            const link = parse(
                reflection.mdToHTML("[guide](https://example.com/?a=1&b=2)")
            ).firstChild;

            expect(link.tagName).toBe("A");
            expect(link.textContent).toBe("guide");
            expect(link.getAttribute("href")).toBe("https://example.com/?a=1&b=2");
            expect(link.getAttribute("target")).toBe("_blank");
            expect(link.getAttribute("rel")).toBe("noopener noreferrer");
        });

        test("keeps asterisks in a link address out of italics", () => {
            const link = parse(
                reflection.mdToHTML("[wiki](https://en.wikipedia.org/wiki/Foo_*bar*)")
            ).firstChild;

            expect(link.getAttribute("href")).toBe("https://en.wikipedia.org/wiki/Foo_*bar*");
            expect(link.querySelector("i")).toBeNull();
            expect(link.textContent).toBe("wiki");
        });

        test("still marks up emphasis in link text and around a link", () => {
            const doc = parse(
                reflection.mdToHTML("*see* [**the** guide](https://example.com) *now*")
            );

            expect(doc.querySelector("a b").textContent).toBe("the");
            expect(Array.from(doc.querySelectorAll("i")).map(i => i.textContent)).toEqual([
                "see",
                "now"
            ]);
        });

        test("drops the target of an unsafe link", () => {
            const link = parse(reflection.mdToHTML("[click](javascript:alert(1))")).firstChild;

            expect(link.hasAttribute("href")).toBe(false);
            expect(link.hasAttribute("target")).toBe(false);
        });

        test("shows HTML in the reply as text", () => {
            const doc = parse(reflection.mdToHTML("<script>alert(1)</script><img src=x>"));

            expect(doc.querySelector("script")).toBeNull();
            expect(doc.querySelector("img")).toBeNull();
            expect(doc.textContent).toBe("<script>alert(1)</script><img src=x>");
        });

        test("handles multiple links on one line and leaves broken links as text", () => {
            const doc = parse(
                reflection.mdToHTML(
                    "[one](https://example.com/1) and [two](https://example.com/2)\n" +
                        "[unclosed](https://example.com\n" +
                        "[missing\n](https://example.com/3)\n" +
                        "[a](https://example.com/a)\u2028[b](https://example.com/b)"
                )
            );
            const links = Array.from(doc.querySelectorAll("a"));

            expect(links.map(a => [a.textContent, a.getAttribute("href")])).toEqual([
                ["one", "https://example.com/1"],
                ["two", "https://example.com/2"],
                ["a", "https://example.com/a"],
                ["b", "https://example.com/b"]
            ]);
            expect(doc.textContent).toContain("[unclosed](https://example.com");
            expect(doc.textContent).toContain("[missing");
        });

        test("parses repeated unclosed link syntax in linear time", () => {
            const samples = [
                "[a](".repeat(2000),
                "[a](b".repeat(2000),
                "[a".repeat(8000),
                "[a\n".repeat(5000) + "[ok](https://example.com)"
            ];

            for (const input of samples) {
                const start = Date.now();
                const html = reflection.mdToHTML(input);
                const elapsed = Date.now() - start;

                expect(elapsed).toBeLessThan(1000);
                if (input.endsWith(")")) {
                    const links = parse(html).querySelectorAll("a");
                    expect(links).toHaveLength(1);
                    expect(links[0].getAttribute("href")).toBe("https://example.com");
                } else {
                    expect(parse(html).querySelectorAll("a")).toHaveLength(0);
                }
            }
        });
    });

    describe("sanitizeHTML", () => {
        test("removes tags that run code or leave the page", () => {
            const doc = parse(
                reflection.sanitizeHTML(
                    "<p>keep</p><script>x</script><iframe></iframe><object></object>" +
                        "<embed><base href='/'><form></form>"
                )
            );

            expect(doc.innerHTML).toBe("<p>keep</p>");
        });

        test("removes event handlers and form actions", () => {
            const el = parse(
                reflection.sanitizeHTML(
                    "<button onclick='x()' onmouseover='y()' formaction='/z' data='d'>b</button>"
                )
            ).firstChild;

            expect(el.attributes).toHaveLength(0);
        });

        test("keeps a harmless style and drops one that loads or runs anything", () => {
            const doc = parse(
                reflection.sanitizeHTML(
                    "<span style='color: red'>a</span>" +
                        "<span style='background: url(http://x)'>b</span>" +
                        "<span style='width: expression(alert(1))'>c</span>"
                )
            );
            const spans = doc.querySelectorAll("span");

            expect(spans[0].getAttribute("style")).toBe("color: red");
            expect(spans[1].hasAttribute("style")).toBe(false);
            expect(spans[2].hasAttribute("style")).toBe(false);
        });

        test("keeps a safe image source and drops an unsafe one", () => {
            const doc = parse(
                reflection.sanitizeHTML("<img src='https://example.com/a.png'><img src='data:x'>")
            );
            const images = doc.querySelectorAll("img");

            expect(images[0].getAttribute("src")).toBe("https://example.com/a.png");
            expect(images[1].hasAttribute("src")).toBe(false);
        });

        test("removes style, meta, link, template, and SVG animation or foreignObject tags", () => {
            const doc = parse(
                reflection.sanitizeHTML(
                    "<p>ok</p><div><style>body{color:red}</style>" +
                        "<meta http-equiv='refresh' content='0;url=javascript:void(0)'>" +
                        "<link rel='stylesheet' href='https://evil.test/x.css'>" +
                        "<template><script>x</script></template>" +
                        "<svg><a href='#ok'><animate attributeName='href' to='javascript:void(0)'></animate></a>" +
                        "<foreignObject><b>hi</b></foreignObject><use href='data:x'></use></svg></div>"
                )
            );

            expect(doc.querySelector("style")).toBeNull();
            expect(doc.querySelector("meta")).toBeNull();
            expect(doc.querySelector("link")).toBeNull();
            expect(doc.querySelector("template")).toBeNull();
            expect(doc.querySelector("animate")).toBeNull();
            expect(doc.querySelector("foreignObject")).toBeNull();
            expect(doc.querySelector("use")).toBeNull();
            expect(doc.querySelector("p").textContent).toBe("ok");
        });

        test("drops unsafe xlink:href, srcset, poster, and CSS-escaped style bypasses", () => {
            const doc = parse(
                reflection.sanitizeHTML(
                    "<svg><a xlink:href='javascript:void(0)'><text>x</text></a></svg>" +
                        "<img srcset='javascript:void(0) 1x, https://example.com/a.png 2x'>" +
                        "<img srcset='https://example.com/a,b.png 1x, https://example.com/c.png 2x'>" +
                        "<video poster='javascript:void(0)'></video>" +
                        "<div style='background: u\\72l(https://example.com/a.png)'>css1</div>" +
                        "<div style='background: u/*x*/rl(https://example.com/a.png)'>css2</div>" +
                        "<div style='font-family: \"data: x\"'>css3</div>" +
                        "<div style='background: image-set(\"data:text/html,x\" 1x)'>css4</div>"
                )
            );

            expect(doc.querySelector("a").hasAttribute("xlink:href")).toBe(false);
            const imgs = doc.querySelectorAll("img");
            expect(imgs[0].hasAttribute("srcset")).toBe(false);
            expect(imgs[1].getAttribute("srcset")).toBe(
                "https://example.com/a,b.png 1x, https://example.com/c.png 2x"
            );
            expect(doc.querySelector("video").hasAttribute("poster")).toBe(false);
            const divs = doc.querySelectorAll("div");
            expect(divs[0].hasAttribute("style")).toBe(false);
            expect(divs[1].hasAttribute("style")).toBe(false);
            expect(divs[2].getAttribute("style")).toBe('font-family: "data: x"');
            expect(divs[3].hasAttribute("style")).toBe(false);
        });

        test("handles many unterminated CSS comments cleanly without backtracking lag", () => {
            const hugeComment = "/*a".repeat(20000);
            const start = Date.now();
            const result = reflection.sanitizeHTML(
                `<div style="color: red; ${hugeComment}">ok</div>`
            );
            const elapsed = Date.now() - start;

            expect(elapsed).toBeLessThan(1000);
            expect(result).toContain('style="color: red;');
        });

        test("rejects escaped-quote URL bypasses and handles long unclosed CSS quotes linearly", () => {
            const escapedQuoteBypass =
                "<div style='content:\\\";background:url(https://evil.example/x.png)'>e1</div>";
            const doc = parse(reflection.sanitizeHTML(escapedQuoteBypass));
            expect(doc.querySelector("div").hasAttribute("style")).toBe(false);

            const longQuotes = `"a`.repeat(20000);
            const start = Date.now();
            const res = reflection.sanitizeHTML(`<div style='color: red; ${longQuotes}'>ok</div>`);
            expect(Date.now() - start).toBeLessThan(1000);
            expect(res).toContain("ok");
        });

        test("handles non-string inputs, descriptorless srcset lists, parens in srcset, and out-of-range CSS escapes", () => {
            expect(reflection.sanitizeHTML(null)).toBe("");
            expect(reflection.sanitizeHTML(42)).toBe("");

            const doc = parse(
                reflection.sanitizeHTML(
                    "<img srcset='https://example.com/a.png, https://example.com/b.png '>" +
                        "<img srcset='https://example.com/a.png (1x), https://example.com/b.png 2x'>" +
                        "<div style='color: \\FFFFFF red; background: u\\72 l(https://example.com/a.png)'>x</div>"
                )
            );

            const imgs = doc.querySelectorAll("img");
            expect(imgs[0].getAttribute("srcset")).toBe(
                "https://example.com/a.png, https://example.com/b.png "
            );
            expect(imgs[1].getAttribute("srcset")).toBe(
                "https://example.com/a.png (1x), https://example.com/b.png 2x"
            );
            expect(doc.querySelector("div").hasAttribute("style")).toBe(false);
        });

        test("respects CSS string comments, CRLF hex terminators, quoted function text, and HTML srcset parens", () => {
            const doc = parse(
                reflection.sanitizeHTML(
                    '<div style=\'font-family:"/*";background:url(https://example.com/x.png);font-family:"*/"\'>s1</div>' +
                        "<div style='background:u\\72&#13;&#10;l(//evil.example/x.png)'>s2</div>" +
                        "<div style='font-family: \"image(test)\"'>s3</div>" +
                        "<img srcset='https://example.com/a.png ((x), data:image/png;base64,AA== 1x'>"
                )
            );

            const divs = doc.querySelectorAll("div");
            expect(divs[0].hasAttribute("style")).toBe(false);
            expect(divs[1].hasAttribute("style")).toBe(false);
            expect(divs[2].getAttribute("style")).toBe('font-family: "image(test)"');
            expect(doc.querySelector("img").hasAttribute("srcset")).toBe(false);
        });

        test("ends CSS strings at unescaped newlines while preserving escaped CRLF continuations", () => {
            const lfBreak =
                '<div style=\'font-family:"x\n;background:image-set("https://evil.example/x.png" 1x)\'>lf</div>';
            const crBreak =
                '<div style=\'font-family:"x&#13;;background:image-set("https://evil.example/x.png" 1x)\'>cr</div>';
            const escapedCrlf = "<div style='font-family: \"data:\\&#13;&#10; x\"'>ok</div>";
            const escapedLf = "<div style='font-family: \"data:\\\n x\"'>ok2</div>";
            const manyCommas = `<img srcset="https://example.com/${",".repeat(20000)}x,">`;

            const start = Date.now();
            const doc = parse(
                reflection.sanitizeHTML(lfBreak + crBreak + escapedCrlf + escapedLf + manyCommas)
            );
            expect(Date.now() - start).toBeLessThan(1000);

            const divs = doc.querySelectorAll("div");
            expect(divs[0].hasAttribute("style")).toBe(false);
            expect(divs[1].hasAttribute("style")).toBe(false);
            expect(divs[2].hasAttribute("style")).toBe(true);
            expect(divs[3].hasAttribute("style")).toBe(true);
            expect(doc.querySelector("img").hasAttribute("srcset")).toBe(true);
        });
    });

    test("isUnsafeUrl is the opposite of isSafeUrl", () => {
        for (const url of ["https://a.b", "http://a.b", "javascript:x", "data:x", "", " "]) {
            expect(reflection.isUnsafeUrl(url)).toBe(!isSafeUrl(url));
        }
    });
});
