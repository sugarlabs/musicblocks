/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Diwangshu Kakoty
 *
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

const fs = require("fs");
const path = require("path");

global.Midi = jest.fn().mockImplementation(() => ({
    header: {
        ticksPerBeat: 480,
        tempos: [],
        timeSignatures: [],
        secondsToTicks: jest.fn(() => 0),
        update: jest.fn()
    },
    addTrack: jest.fn(() => ({
        addNote: jest.fn(),
        name: "",
        instrument: { number: 0 },
        channel: 0
    })),
    toArray: jest.fn(() => new Uint8Array([1, 2, 3]))
}));

global.jQuery = jest.fn(() => ({
    on: jest.fn(),
    trigger: jest.fn()
}));
global.jQuery.noConflict = jest.fn(() => global.jQuery);
global._ = jest.fn(str => str);
global._THIS_IS_TURTLE_BLOCKS_ = true;
global.TITLESTRING = "Music Blocks";
global.GUIDEURL = "Docs/guide/guide.html";
global.fileExt = jest.fn(file => {
    if (!file) {
        // This covers both null & undefined
        return "";
    }
    const parts = file.split(".");
    if (parts.length === 1 || (parts[0] === "" && parts.length === 2)) {
        return "";
    }
    // Matches the real fileExt (js/utils/utils-logic.js): extensions compare lowercase.
    return parts.pop().toLowerCase();
});
global.window = {
    isElectron: false,
    prompt: jest.fn()
};
global.document = {
    createElement: jest.fn(() => ({
        setAttribute: jest.fn(),
        click: jest.fn()
    })),
    body: {
        appendChild: jest.fn(),
        removeChild: jest.fn()
    }
};
global.docById = jest.fn(id => document.getElementById(id));
global.docByClass = jest.fn(classname => document.getElementsByClassName(classname));
global.mockRunLogoCommands = jest.fn();
global.mockDownload = jest.fn();
const {
    MIDI_MAJOR_KEY_SHARPS,
    MIDI_MODE_SHARPS,
    MIDI_MINOR_MODES
} = require("../utils/musicutils-constants");
Object.assign(global, { MIDI_MAJOR_KEY_SHARPS, MIDI_MODE_SHARPS, MIDI_MINOR_MODES });
// Load SaveInterface using CommonJS export (added for Jest compatibility)
// Jest's CommonJS require does not support the RequireJS pattern:
//     require(["module"], callback)
// Since SaveInterface.js uses this pattern for lazy-loaded exports,
// we load it manually with a custom require that detects array arguments
// and immediately invokes the callback (globals are already mocked above).
const {
    SaveInterface,
    restoreRecordedNotation,
    prepareFreshNotation,
    keySignatureForMidi,
    addMidiKeySignatures
} = require("../SaveInterface");
const { escapeHTML } = require("../utils/utils");
global.escapeHTML = escapeHTML;
const util = require("util");
global.TextEncoder = util.TextEncoder;
global.TextDecoder = util.TextDecoder;
global.normalizeNoteAccidentals = note => {
    const map = { "♭": "b", "♯": "#", "𝄫": "bb", "𝄪": "x" };
    return note.replace(/[♭♯𝄫𝄪]/gu, m => map[m]);
};
const { LILYPONDHEADER, escapeLilypondString } = require("../lilypond");
global.LILYPONDHEADER = LILYPONDHEADER;
global.escapeLilypondString = escapeLilypondString;

describe("SaveInterface", () => {
    let mockActivity;
    let saveInterface;

    beforeEach(() => {
        mockActivity = {
            beginnerMode: false,
            turtleBlocksScale: 1,
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "My Project")
            }
        };
        saveInterface = new SaveInterface(mockActivity);
    });

    it("should initialize with the correct default values", () => {
        expect(saveInterface.activity).toBe(mockActivity);
        expect(saveInterface.filename).toBeNull();
        expect(saveInterface.notationConvert).toBe("");
        expect(saveInterface.timeLastSaved).toBe(-100);
    });

    it("should store activity instance correctly", () => {
        const newActivity = { beginnerMode: true };
        const instance = new SaveInterface(newActivity);
        expect(instance.activity).toBe(newActivity);
    });
});

describe("download", () => {
    let instance;

    beforeEach(() => {
        const mockActivity = {
            beginnerMode: false,
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "My Project")
            }
        };
        instance = new SaveInterface(mockActivity);
        document.body.innerHTML = "";
        delete window.MBDialog;
        mockDownloadURL = jest.spyOn(instance, "downloadURL");
        Object.defineProperty(window, "prompt", {
            writable: true,
            value: jest.fn(() => "My Project.abc")
        });
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it("should set correct filename and extension when defaultfilename is provided", () => {
        instance.download("abc", "data", "custom");
        expect(mockDownloadURL).toHaveBeenCalledWith("custom.abc", "data");
    });

    it("should default filename to 'My Project.abc' if defaultfilename is null", () => {
        instance.download("abc", "data", null);
        expect(mockDownloadURL).toHaveBeenCalledWith("My Project.abc", "data");
    });

    it("should append the extension if not present in the filename", () => {
        instance.download("wav", "data", "My Project");
        expect(mockDownloadURL).toHaveBeenCalledWith("My Project.wav", "data");
    });

    it("should not append the extension if already present in the filename", () => {
        instance.download("xml", "data", "My Project");
        expect(mockDownloadURL).toHaveBeenCalledWith("My Project.xml", "data");
    });

    it("should not append an extension when its case differs", () => {
        instance.download("html", "data", "lesson.HTML");
        expect(mockDownloadURL).toHaveBeenCalledWith("lesson.HTML", "data");
    });

    it("should handle null data safely in download", () => {
        const other = new SaveInterface({
            PlanetInterface: { getCurrentProjectName: () => "Test" }
        });
        const spy = jest.spyOn(other, "downloadURL");
        other.download("abc", null, null);
        expect(spy).toHaveBeenCalled();
    });

    it("should NOT download when user cancels prompt", () => {
        const other = new SaveInterface({
            PlanetInterface: { getCurrentProjectName: () => "Test" }
        });
        window.prompt = jest.fn(() => null);
        const spy = jest.spyOn(other, "downloadURL");
        other.download("abc", "data", null);
        expect(spy).not.toHaveBeenCalled();
    });

    it("calls the success callback only after a download completes", () => {
        const onSuccess = jest.fn();

        instance.download("abc", "data", "My Project", onSuccess);

        expect(mockDownloadURL).toHaveBeenCalled();
        expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    it("does not call the success callback when the user cancels", () => {
        const onSuccess = jest.fn();
        window.prompt = jest.fn(() => null);

        instance.download("abc", "data", null, onSuccess);

        expect(onSuccess).not.toHaveBeenCalled();
    });

    it("should revoke the Blob URL when the user cancels the prompt", () => {
        global.URL.revokeObjectURL = jest.fn();
        window.prompt = jest.fn(() => null);
        instance.download("svg", "blob:mock-svg", null);
        expect(mockDownloadURL).not.toHaveBeenCalled();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-svg");
    });

    it("should revoke the Blob URL when the MBDialog prompt is cancelled", async () => {
        global.URL.revokeObjectURL = jest.fn();
        let cancelled;
        window.MBDialog = { prompt: jest.fn(() => (cancelled = Promise.resolve(null))) };
        instance.download("svg", "blob:mock-svg", null);
        await cancelled;
        expect(mockDownloadURL).not.toHaveBeenCalled();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-svg");
    });

    it.each(["", "   ", ".", "..", "...", " . ", ".html", "  .HTML  "])(
        "cancels download and revokes Blob URL when prompt receives blank, dot-only, or extension-only filename %j (#10051)",
        async blankName => {
            global.URL.revokeObjectURL = jest.fn();
            const onSuccess = jest.fn();
            const showToastSpy = jest.spyOn(instance, "showToast");
            let promptPromise;
            window.MBDialog = {
                prompt: jest.fn(() => (promptPromise = Promise.resolve(blankName)))
            };

            instance.download("html", "blob:mock-html", null, onSuccess);
            await promptPromise;

            expect(mockDownloadURL).not.toHaveBeenCalled();
            expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-html");
            expect(showToastSpy).not.toHaveBeenCalled();
            expect(onSuccess).not.toHaveBeenCalled();
        }
    );

    it("preserves numeric and valid direct defaultfilenames (#10051)", () => {
        global.URL.revokeObjectURL = jest.fn();
        const onSuccess = jest.fn();

        instance.download("json", "blob:num", 123, onSuccess);
        expect(mockDownloadURL).toHaveBeenCalledWith("123.json", "blob:num");

        instance.download("json", "blob:heap", "heap", onSuccess);
        expect(mockDownloadURL).toHaveBeenCalledWith("heap.json", "blob:heap");
        expect(onSuccess).toHaveBeenCalledTimes(2);
    });

    it.each([".json", " .JSON ", ".", "   "])(
        "cancels download and revokes Blob URL once for invalid direct defaultfilename %j (#10051)",
        invalid => {
            global.URL.revokeObjectURL = jest.fn();
            const onSuccess = jest.fn();

            instance.download("json", "blob:bad", invalid, onSuccess);

            expect(mockDownloadURL).not.toHaveBeenCalled();
            expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
            expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:bad");
            expect(onSuccess).not.toHaveBeenCalled();
        }
    );

    it("cancels download cleanly when native prompt returns empty or whitespace string (#10051)", () => {
        global.URL.revokeObjectURL = jest.fn();
        const onSuccess = jest.fn();
        window.prompt = jest.fn(() => "   ");

        instance.download("abc", "blob:mock-abc", null, onSuccess);

        expect(mockDownloadURL).not.toHaveBeenCalled();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-abc");
        expect(onSuccess).not.toHaveBeenCalled();
    });

    it("falls back to 'My Project' when planet project name is only whitespace (#10051)", () => {
        const other = new SaveInterface({
            PlanetInterface: { getCurrentProjectName: () => "   " }
        });
        window.prompt = jest.fn((_msg, def) => def);
        const spy = jest.spyOn(other, "downloadURL");

        other.download("html", "data", null);

        expect(window.prompt).toHaveBeenCalledWith("Filename:", "My Project.html");
        expect(spy).toHaveBeenCalledWith("My Project.html", "data");
    });

    it("should handle empty extension gracefully", () => {
        const other = new SaveInterface({
            PlanetInterface: { getCurrentProjectName: () => "Test" }
        });
        const spy = jest.spyOn(other, "downloadURL");
        other.download("", "data", "file");
        expect(spy).toHaveBeenCalled();
    });

    it("should sanitize filename with spaces", () => {
        const other = new SaveInterface({
            PlanetInterface: { getCurrentProjectName: () => "My Project Name" }
        });
        delete window.MBDialog;
        window.prompt = jest.fn(() => "My Project Name.abc");
        const spy = jest.spyOn(other, "downloadURL");
        other.download("abc", "data", null);
        expect(spy).toHaveBeenCalledWith("My Project Name.abc", "data");
    });

    it("should use MBDialog prompt when available", async () => {
        const mockPrompt = jest.fn(() => Promise.resolve("file"));
        window.MBDialog = { prompt: mockPrompt };
        const other = new SaveInterface({
            PlanetInterface: { getCurrentProjectName: () => "Test" }
        });
        await other.download("abc", "data", null);
        expect(mockPrompt).toHaveBeenCalled();
    });
});

describe("downloadURL", () => {
    let instance;
    const mockActivity = { PlanetInterface: { getCurrentProjectName: jest.fn(() => "Test") } };

    beforeEach(() => {
        instance = new SaveInterface(mockActivity);
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it("should create an anchor tag and trigger a download", () => {
        const filename = "test.txt";
        const dataurl = "data:text/plain;base64,SGVsbG8gd29ybGQ=";
        document.body.appendChild = jest.fn();
        document.body.removeChild = jest.fn();
        const clickMock = jest.fn();

        jest.spyOn(document, "createElement").mockImplementation(() => {
            return {
                setAttribute: jest.fn(),
                click: clickMock
            };
        });

        instance.downloadURL(filename, dataurl);

        expect(document.createElement).toHaveBeenCalledWith("a");
        expect(clickMock).toHaveBeenCalled();
        expect(document.body.appendChild).toHaveBeenCalled();
        expect(document.body.removeChild).toHaveBeenCalled();
    });

    it("should revoke object URL after download", () => {
        global.URL.revokeObjectURL = jest.fn();
        instance.downloadURL("file.txt", "blob:url");
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:url");
    });
});

describe("save HTML methods", () => {
    let instance;
    let activity;

    beforeEach(() => {
        jest.useFakeTimers();
        activity = {
            htmlSaveTemplate:
                "<html><body><h1>{{ project_name }}</h1><p>{{ project_description }}</p><img src='{{ project_image }}'/><div>{{ data }}</div></body></html>",
            prepareExport: jest.fn(() => "Mock Exported Data"),
            PlanetInterface: {
                getCurrentProjectDescription: jest.fn(() => "Mock Description"),
                getCurrentProjectName: jest.fn(() => "Mock Project"),
                getCurrentProjectImage: jest.fn(() => "mock-image.png")
            }
        };
        instance = new SaveInterface(activity);
        global.URL.createObjectURL = jest.fn(() => "blob:mock-html");
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it("should replace placeholders with actual project data", () => {
        let file = activity.htmlSaveTemplate;
        file = file
            .replace(
                /{{ project_description }}/g,
                activity.PlanetInterface.getCurrentProjectDescription()
            )
            .replace(/{{ project_name }}/g, activity.PlanetInterface.getCurrentProjectName())
            .replace(/{{ data }}/g, activity.prepareExport())
            .replace(/{{ project_image }}/g, activity.PlanetInterface.getCurrentProjectImage());

        expect(file).toContain("<h1>Mock Project</h1>");
        expect(file).toContain("<p>Mock Description</p>");
        expect(file).toContain("<img src='mock-image.png'/>");
        expect(file).toContain("<div>Mock Exported Data</div>");
    });

    it("should escape HTML special characters in prepareHTML to prevent XSS", () => {
        const xssActivity = {
            beginnerMode: false,
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => '<script>alert("XSS")</script>'),
                getCurrentProjectDescription: jest.fn(() => "<img src=x onerror=alert(1)>"),
                getCurrentProjectImage: jest.fn(() => '" onload="alert(1)')
            },
            prepareExport: jest.fn(() => '"><script>steal()</script>')
        };

        const si = new SaveInterface(xssActivity);
        const html = si.prepareHTML();

        // Raw HTML tags must be escaped — no unescaped script or img tags from user input
        expect(html).not.toContain("<script>alert");
        expect(html).not.toContain("<img src=x");

        // Escaped values MUST contain encoded entities
        expect(html).toContain("&lt;script&gt;");
        expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
        expect(html).toContain("&lt;/script&gt;");
    });

    it("should block unsafe project image URLs in prepareHTML", () => {
        const unsafeImageActivity = {
            beginnerMode: false,
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "Mock Project"),
                getCurrentProjectDescription: jest.fn(() => "Mock Description"),
                getCurrentProjectImage: jest.fn(() => "javascript:alert(1)")
            },
            prepareExport: jest.fn(() => "Mock Exported Data")
        };

        const si = new SaveInterface(unsafeImageActivity);
        const html = si.prepareHTML();

        expect(html).toContain('src=""');
        expect(html).not.toContain("javascript:alert(1)");
    });

    it("should reject non-image data URLs in prepareHTML", () => {
        const dataUrlActivity = {
            beginnerMode: false,
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "Mock Project"),
                getCurrentProjectDescription: jest.fn(() => "Mock Description"),
                getCurrentProjectImage: jest.fn(() => "data:text/html;base64,PHNjcmlwdD4=")
            },
            prepareExport: jest.fn(() => "Mock Exported Data")
        };

        const si = new SaveInterface(dataUrlActivity);
        const html = si.prepareHTML();

        expect(html).toContain('src=""');
        expect(html).not.toContain("data:text/html;base64,PHNjcmlwdD4=");
    });

    it("should allow valid image data URLs in prepareHTML", () => {
        const validImageActivity = {
            beginnerMode: false,
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "Mock Project"),
                getCurrentProjectDescription: jest.fn(() => "Mock Description"),
                getCurrentProjectImage: jest.fn(
                    () => "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA"
                )
            },
            prepareExport: jest.fn(() => "Mock Exported Data")
        };

        const si = new SaveInterface(validImageActivity);
        const html = si.prepareHTML();

        expect(html).toContain("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA");
    });

    it("should compose exported page initialization with other load handlers", () => {
        const si = new SaveInterface({
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "Mock Project"),
                getCurrentProjectDescription: jest.fn(() => "Mock Description"),
                getCurrentProjectImage: jest.fn(() => "mock-image.png")
            },
            prepareExport: jest.fn(() => "Mock Exported Data")
        });

        const html = si.prepareHTML();

        expect(html).toContain('window.addEventListener("load", function() {');
        expect(html).not.toContain("window.onload = function()");
    });

    it("should not expand $ replacement patterns from project data in prepareHTML", () => {
        const { unescapeHTML, extractProjectDataFromHTML } = require("../utils/utils");
        const data = JSON.stringify([
            [0, ["text", { value: "Price: 5$" }], 0, 0, [null]],
            [1, ["text", { value: "cost $$5" }], 0, 0, [null]],
            [2, ["text", { value: "a$<b $' $&" }], 0, 0, [null]]
        ]);
        const si = new SaveInterface({
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "My $& project"),
                getCurrentProjectDescription: jest.fn(() => "Costs 5$'"),
                getCurrentProjectImage: jest.fn(() => "")
            },
            prepareExport: jest.fn(() => data)
        });

        const html = si.prepareHTML();

        expect(html).toContain("<title>My $&amp; project</title>");
        expect(html).toContain("<p>Costs 5$&#039;</p>");
        const extracted = extractProjectDataFromHTML(html.replace(/\n/g, " "));
        expect(unescapeHTML(extracted)).toBe(data);
    });

    it("should not expand placeholders written inside project text in prepareHTML", () => {
        const si = new SaveInterface({
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "{{ data }} tune"),
                getCurrentProjectDescription: jest.fn(
                    () => "see {{ project_name }} and {{ project_image }}"
                ),
                getCurrentProjectImage: jest.fn(() => "mock-image.png")
            },
            prepareExport: jest.fn(() => "Mock Exported Data")
        });

        const html = si.prepareHTML();

        expect(html).toContain("<title>{{ data }} tune</title>");
        expect(html).toContain("<p>see {{ project_name }} and {{ project_image }}</p>");
        expect(html.split("Mock Exported Data")).toHaveLength(2);
        expect(html).toContain('src="mock-image.png"');
    });

    it("escapeHTML should encode all five HTML special characters", () => {
        expect(escapeHTML("&<>\"'")).toBe("&amp;&lt;&gt;&quot;&#039;");
    });

    it("should use the active Planet project metadata in prepareHTML", () => {
        const activity = {
            prepareExport: jest.fn(() => "Mock Exported Data"),
            planet: {
                getCurrentProjectName: jest.fn(() => "Planet Project"),
                getCurrentProjectDescription: jest.fn(() => "Planet Description"),
                getCurrentProjectImage: jest.fn(() => "planet-image.png")
            }
        };

        const html = new SaveInterface(activity).prepareHTML();

        expect(html).toContain("<title>Planet Project</title>");
        expect(html).toContain("<p>Planet Description</p>");
        expect(html).toContain('src="planet-image.png"');
    });

    it("should handle missing project fields gracefully in prepareHTML", () => {
        const activity = {
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => null),
                getCurrentProjectDescription: jest.fn(() => null),
                getCurrentProjectImage: jest.fn(() => null)
            },
            prepareExport: jest.fn(() => null)
        };

        const si = new SaveInterface(activity);
        const html = si.prepareHTML();

        expect(html).toBeDefined();
    });

    it("should handle undefined project name", () => {
        const activity = {
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => undefined)
            },
            prepareExport: jest.fn(() => "data")
        };

        const si = new SaveInterface(activity);
        const html = si.prepareHTML();

        expect(html).toBeDefined();
    });

    it("should handle missing htmlSaveTemplate", () => {
        const si = new SaveInterface({
            PlanetInterface: {},
            prepareExport: () => "data"
        });

        const html = si.prepareHTML();

        expect(html).toBeDefined();
    });

    it("should handle empty export data", () => {
        const activity = {
            PlanetInterface: {},
            prepareExport: jest.fn(() => "")
        };

        const si = new SaveInterface(activity);
        const html = si.prepareHTML();

        expect(html).toContain("");
    });

    it("should call prepareHTML and download the file", () => {
        const mockPrepareHTML = jest.fn(() => "<html>Mock HTML</html>");

        const activity = {
            save: {
                prepareHTML: mockPrepareHTML,
                download: mockDownload
            }
        };

        instance.saveHTML(activity);

        expect(mockPrepareHTML).toHaveBeenCalled();
        expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
        expect(mockDownload).toHaveBeenCalledWith("html", "blob:mock-html", null);
    });

    it("should call prepareHTML and download the file with the correct filename", () => {
        const mockPrepareHTML = jest.fn(() => "<html>Mock HTML</html>");
        const mockGetProjectName = jest.fn(() => "MockProject");
        const activity = {
            save: {
                prepareHTML: mockPrepareHTML,
                downloadURL: mockDownloadURL
            },
            PlanetInterface: {
                getCurrentProjectName: mockGetProjectName
            }
        };

        instance.saveHTMLNoPrompt(activity);

        expect(mockPrepareHTML).toHaveBeenCalled();
        expect(mockGetProjectName).toHaveBeenCalled();
        expect(mockDownloadURL).toHaveBeenCalledWith("MockProject.html", "blob:mock-html");
    });

    it("should use the active Planet project name for HTML downloads without a prompt", () => {
        const activity = {
            save: {
                prepareHTML: jest.fn(() => "<html>Mock HTML</html>"),
                downloadURL: jest.fn()
            },
            planet: {
                getCurrentProjectName: jest.fn(() => "Planet Project")
            }
        };

        instance.saveHTMLNoPrompt(activity);

        expect(activity.save.downloadURL).toHaveBeenCalledWith(
            "Planet Project.html",
            "blob:mock-html"
        );
    });

    it("should fallback filename when PlanetInterface is missing", () => {
        const activity = {
            save: {
                prepareHTML: jest.fn(() => "<html></html>"),
                downloadURL: jest.fn()
            }
        };

        instance.saveHTMLNoPrompt(activity);

        expect(activity.save.downloadURL).toHaveBeenCalledWith("My_Project.html", "blob:mock-html");
    });
});

describe("saveMIDI Method", () => {
    let instance;
    let activity, mockLogo;

    beforeEach(() => {
        mockLogo = {
            runningMIDI: false,
            runLogoCommands: jest.fn()
        };
        activity = { logo: mockLogo };
        instance = new SaveInterface(activity);
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it("should set runningMIDI to true and run logo commands", () => {
        instance.saveMIDI(activity);
        expect(activity.logo.runningMIDI).toBe(true);
        expect(activity.logo.runLogoCommands).toHaveBeenCalled();
        expect(document.body.style.cursor).toBe("wait");
    });

    it("should restore default cursor when no start blocks are executed", () => {
        mockLogo.runLogoCommands = jest.fn(() => {
            mockLogo.runningMIDI = false;
        });
        instance.saveMIDI(activity);
        expect(activity.logo.runningMIDI).toBe(false);
        expect(document.body.style.cursor).toBe("default");
    });
});

describe("afterSaveMIDI", () => {
    let instance;
    let mockActivity;

    beforeEach(() => {
        jest.useFakeTimers();
        mockActivity = {
            logo: {
                _midiData: {
                    0: [
                        {
                            note: ["G4"],
                            duration: 4,
                            bpm: 90,
                            instrument: "guitar"
                        },
                        {
                            note: ["E4"],
                            duration: 4,
                            bpm: 90,
                            instrument: "guitar"
                        }
                    ]
                }
            },
            save: {
                download: jest.fn()
            }
        };
        instance = new SaveInterface(mockActivity);
        instance.activity = mockActivity;

        global.URL.createObjectURL = jest.fn(() => "mockURL");
        global.getMidiInstrument = jest.fn(() => ({
            default: 0,
            guitar: 25
        }));
        global.getMidiDrum = jest.fn(() => ({
            "snare drum": 38,
            "kick drum": 36
        }));
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it("should generate MIDI and trigger download", () => {
        instance.afterSaveMIDI();
        jest.runAllTimers();

        expect(Midi).toHaveBeenCalled();
        expect(mockActivity.save.download).toHaveBeenCalledWith("midi", "mockURL", null);
        expect(mockActivity.logo._midiData).toEqual({});
        expect(document.body.style.cursor).toBe("default");
    });

    it("should defer MIDI generation without a fixed export delay", () => {
        const data = mockActivity.logo._midiData;
        document.body.style.cursor = "wait";

        instance.afterSaveMIDI();

        expect(mockActivity.save.download).not.toHaveBeenCalled();
        expect(mockActivity.logo._midiData).toBe(data);
        expect(document.body.style.cursor).toBe("wait");

        jest.advanceTimersByTime(0);

        expect(mockActivity.save.download).toHaveBeenCalledWith("midi", "mockURL", null);
        expect(mockActivity.logo._midiData).toEqual({});
        expect(document.body.style.cursor).toBe("default");
    });

    it("should handle empty MIDI data gracefully", () => {
        mockActivity.logo._midiData = {};
        instance.afterSaveMIDI();
        jest.runAllTimers();
        expect(mockActivity.save.download).toHaveBeenCalled();
    });

    it("should create instrument tracks and add notes correctly", () => {
        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const instrumentTrack = tracks.find(track => track.name === "Track 1 - guitar");
        expect(instrumentTrack.instrument.number).toBe(25);
        expect(instrumentTrack.addNote).toHaveBeenNthCalledWith(1, {
            name: "G4",
            time: 0,
            duration: 0.6666666666666666,
            velocity: 0.8
        });
        expect(instrumentTrack.addNote).toHaveBeenNthCalledWith(2, {
            name: "E4",
            time: 0.6666666666666666,
            duration: 0.6666666666666666,
            velocity: 0.8
        });
    });

    it("writes the part of a staccato note that sounds and keeps the next note on time", () => {
        // A quarter note in a 1/16 staccato sounds for a quarter of its length.
        mockActivity.logo._midiData[0][0].sounding = 1 / 4;

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const instrumentTrack = tracks.find(track => track.name === "Track 1 - guitar");
        expect(
            instrumentTrack.addNote.mock.calls.map(([n]) => [n.name, n.time, n.duration])
        ).toEqual([
            ["G4", 0, 0.6666666666666666 / 4],
            ["E4", 0.6666666666666666, 0.6666666666666666]
        ]);
    });

    it("should convert ## to x for Tone.js Midi compatibility (Issue #10423)", () => {
        mockActivity.logo._midiData = {
            0: [
                {
                    note: ["D##4"],
                    duration: 4,
                    bpm: 90,
                    instrument: "guitar"
                }
            ]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const instrumentTrack = tracks.find(track => track.name === "Track 1 - guitar");
        expect(instrumentTrack.addNote).toHaveBeenCalledWith({
            name: "Dx4",
            time: 0,
            duration: 0.6666666666666666,
            velocity: 0.8
        });
    });

    it("should safely fall back to sounding pitch when addNote throws on unparseable accidentals (Issue #10423)", () => {
        mockActivity.logo._midiData = {
            0: [
                {
                    note: ["D###4"],
                    duration: 4,
                    bpm: 90,
                    instrument: "guitar"
                }
            ]
        };

        const savedParseNoteString = global.parseNoteString;
        const savedMidi = global.Midi;

        global.parseNoteString = jest.fn(() => ["D###", 4]);

        let firstCall = true;
        const mockTrack = {
            addNote: jest.fn(arg => {
                if (firstCall) {
                    firstCall = false;
                    throw new TypeError("Cannot read properties of null (reading '1')");
                }
            }),
            name: "",
            instrument: { number: 0 },
            channel: 0
        };

        global.Midi = jest.fn(() => ({
            header: {
                ticksPerBeat: 480,
                tempos: [],
                timeSignatures: [],
                secondsToTicks: jest.fn(() => 0),
                update: jest.fn()
            },
            addTrack: jest.fn(() => mockTrack),
            toArray: jest.fn(() => new Uint8Array([1, 2, 3]))
        }));

        try {
            instance.afterSaveMIDI();
            jest.runAllTimers();
        } finally {
            global.parseNoteString = savedParseNoteString;
            global.Midi = savedMidi;
        }

        expect(mockTrack.addNote).toHaveBeenCalledTimes(2);
        // D + 3 semitones = F4
        expect(mockTrack.addNote).toHaveBeenLastCalledWith({
            name: "F4",
            time: 0,
            duration: 0.6666666666666666,
            velocity: 0.8
        });
    });

    it("should handle failed recovery gracefully when addNote throws on unparseable input (Issue #10423)", () => {
        mockActivity.logo._midiData = {
            0: [
                {
                    note: ["invalidNote"],
                    duration: 4,
                    bpm: 90,
                    instrument: "guitar"
                }
            ]
        };

        const savedParseNoteString = global.parseNoteString;
        const savedMidi = global.Midi;

        global.parseNoteString = jest.fn(() => null);

        const mockTrack = {
            addNote: jest.fn(() => {
                throw new TypeError("Cannot read properties of null (reading '1')");
            }),
            name: "",
            instrument: { number: 0 },
            channel: 0
        };

        global.Midi = jest.fn(() => ({
            header: {
                ticksPerBeat: 480,
                tempos: [],
                timeSignatures: [],
                secondsToTicks: jest.fn(() => 0),
                update: jest.fn()
            },
            addTrack: jest.fn(() => mockTrack),
            toArray: jest.fn(() => new Uint8Array([1, 2, 3]))
        }));

        try {
            instance.afterSaveMIDI();
            jest.runAllTimers();
        } finally {
            global.parseNoteString = savedParseNoteString;
            global.Midi = savedMidi;
        }

        // Export finishes without unhandled exception
        expect(mockActivity.save.download).toHaveBeenCalled();
    });

    it("should skip notes with zero or invalid duration and not corrupt globalTime with Infinity", () => {
        mockActivity.logo._midiData = {
            0: [
                {
                    note: ["C4"],
                    duration: 0,
                    bpm: 90,
                    instrument: "guitar"
                },
                {
                    note: ["D4"],
                    duration: -2,
                    bpm: 90,
                    instrument: "guitar"
                },
                {
                    note: ["E4"],
                    duration: NaN,
                    bpm: 90,
                    instrument: "guitar"
                },
                {
                    note: ["F4"],
                    duration: 4,
                    bpm: 90,
                    instrument: "guitar"
                }
            ]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const instrumentTrack = tracks.find(track => track.name === "Track 1 - guitar");

        // The zero, negative, and NaN duration notes should be skipped.
        // F4 should be the only note added, starting at time 0 (not Infinity).
        expect(instrumentTrack.addNote).toHaveBeenCalledTimes(1);
        expect(instrumentTrack.addNote).toHaveBeenCalledWith({
            name: "F4",
            time: 0,
            duration: 0.6666666666666666,
            velocity: 0.8
        });
    });

    it("should handle drum notes with invalid bpm safely by falling back to 90 bpm", () => {
        mockActivity.logo._midiData = {
            0: [
                {
                    note: ["snare drum"],
                    drum: ["snare drum"],
                    duration: 4,
                    bpm: 0,
                    instrument: "drums"
                }
            ]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const drumTrack = tracks.find(track => track.name === "Track 1 - snare drum");

        expect(drumTrack.addNote).toHaveBeenCalledWith({
            midi: 38,
            time: 0,
            duration: 0.6666666666666666,
            velocity: 0.9
        });
    });

    it("starts the notes inside a note with it", () => {
        const note = (name, duration, depth) => ({
            note: [name],
            duration,
            bpm: 60,
            instrument: "guitar",
            depth
        });
        mockActivity.logo._midiData = {
            // F, then a half note A with C and a quarter note D in it. D has E and E in it.
            0: [
                note("F4", 4, 0),
                note("C4", 4, 1),
                note("E4", 8, 2),
                note("E4", 8, 2),
                note("D4", 4, 1),
                note("A4", 2, 0),
                note("G4", 4, 0)
            ]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const track = tracks.find(t => t.name === "Track 1 - guitar");
        expect(track.addNote.mock.calls.map(([written]) => [written.name, written.time])).toEqual([
            ["F4", 0],
            ["C4", 1],
            ["E4", 2],
            ["E4", 2.5],
            ["D4", 2],
            ["A4", 1],
            ["G4", 3]
        ]);
    });

    it("writes both the pitch and the drum of a note that plays both", () => {
        mockActivity.logo._midiData = {
            0: [
                // A note with only a drum is recorded with a rest for its pitch.
                { note: ["R"], drum: "snare drum", duration: 4, bpm: 90, instrument: "guitar" },
                { note: ["G4"], drum: "kick drum", duration: 4, bpm: 90, instrument: "guitar" },
                { note: ["A4"], duration: 4, bpm: 90, instrument: "guitar" }
            ]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const track = name => tracks.find(t => t.name === name);
        const beat = 0.6666666666666666;

        expect(track("Track 1 - snare drum").addNote.mock.calls).toEqual([
            [{ midi: 38, time: 0, duration: beat, velocity: 0.9 }]
        ]);
        expect(track("Track 1 - kick drum").addNote.mock.calls).toEqual([
            [{ midi: 36, time: beat, duration: beat, velocity: 0.9 }]
        ]);
        expect(track("Track 1 - guitar").addNote.mock.calls).toEqual([
            [{ name: "G4", time: beat, duration: beat, velocity: 0.8 }],
            [{ name: "A4", time: 2 * beat, duration: beat, velocity: 0.8 }]
        ]);
    });

    it("writes every drum and pitch of a mixed Note at the same time", () => {
        mockActivity.logo._midiData = {
            0: [
                {
                    note: ["C4", "E4"],
                    drum: ["kick drum", "snare drum"],
                    duration: 4,
                    bpm: 90,
                    instrument: "piano"
                }
            ]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const track = name => tracks.find(t => t.name === name);
        const beat = 0.6666666666666666;

        expect(track("Track 1 - kick drum").addNote.mock.calls).toEqual([
            [{ midi: 36, time: 0, duration: beat, velocity: 0.9 }]
        ]);
        expect(track("Track 1 - snare drum").addNote.mock.calls).toEqual([
            [{ midi: 38, time: 0, duration: beat, velocity: 0.9 }]
        ]);
        expect(track("Track 1 - piano").addNote.mock.calls).toEqual([
            [{ name: "C4", time: 0, duration: beat, velocity: 0.8 }],
            [{ name: "E4", time: 0, duration: beat, velocity: 0.8 }]
        ]);
    });

    it("writes the drum and every pitch of a chord with a rest in it, but not the rest", () => {
        mockActivity.logo._midiData = {
            0: [
                {
                    note: ["R", "G4", "B4"],
                    drum: "kick drum",
                    duration: 4,
                    bpm: 90,
                    instrument: "guitar"
                }
            ]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const track = name => tracks.find(t => t.name === name);
        const beat = 0.6666666666666666;

        expect(track("Track 1 - kick drum").addNote.mock.calls).toEqual([
            [{ midi: 36, time: 0, duration: beat, velocity: 0.9 }]
        ]);
        expect(track("Track 1 - guitar").addNote.mock.calls).toEqual([
            [{ name: "G4", time: 0, duration: beat, velocity: 0.8 }],
            [{ name: "B4", time: 0, duration: beat, velocity: 0.8 }]
        ]);
    });

    it("keeps the pitch off the drum track when the instrument is named like the drum", () => {
        mockActivity.logo._midiData = {
            0: [{ note: ["G4"], drum: "kick drum", duration: 4, bpm: 90, instrument: "kick drum" }]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const tracks = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value);
        const [drumTrack, instrumentTrack] = tracks.filter(t => t.name === "Track 1 - kick drum");
        const beat = 0.6666666666666666;

        expect(drumTrack.channel).toBe(9);
        expect(drumTrack.addNote.mock.calls).toEqual([
            [{ midi: 36, time: 0, duration: beat, velocity: 0.9 }]
        ]);
        expect(instrumentTrack.channel).not.toBe(9);
        expect(instrumentTrack.addNote.mock.calls).toEqual([
            [{ name: "G4", time: 0, duration: beat, velocity: 0.8 }]
        ]);
    });

    it("adds no instrument track for notes that only play drums", () => {
        mockActivity.logo._midiData = {
            0: [{ note: ["R"], drum: "snare drum", duration: 4, bpm: 90, instrument: "guitar" }]
        };

        instance.afterSaveMIDI();
        jest.runAllTimers();

        const names = Midi.mock.results[0].value.addTrack.mock.results.map(res => res.value.name);
        expect(names).toEqual(["Track 1", "Track 1 - snare drum"]);
    });
});

describe("afterSaveMIDI tempo and time signatures", () => {
    const { Midi: ToneMidi } = require("@tonejs/midi");
    let mockMidi;
    let instance;
    let exported;

    // Exports the notes through the real MIDI library and reads the file back.
    const exportMidi = data => {
        instance.activity.logo._midiData = data;
        instance.afterSaveMIDI();
        jest.runAllTimers();
        return new ToneMidi(exported);
    };

    const note = (name, duration, bpm, meter) => ({
        note: [name],
        duration,
        bpm,
        instrument: "guitar",
        meter
    });

    const noteTicks = (midi, trackName) =>
        midi.tracks
            .find(track => track.name === trackName)
            .notes.map(n => [n.ticks, n.durationTicks]);

    beforeEach(() => {
        jest.useFakeTimers();
        mockMidi = global.Midi;
        global.Midi = class extends ToneMidi {
            toArray() {
                exported = super.toArray();
                return exported;
            }
        };
        const activity = { logo: {}, save: { download: jest.fn() } };
        instance = new SaveInterface(activity);
        instance.activity = activity;
        global.URL.createObjectURL = jest.fn(() => "mockURL");
        global.getMidiInstrument = jest.fn(() => ({ default: 0, guitar: 25 }));
        global.getMidiDrum = jest.fn(() => ({}));
    });

    afterEach(() => {
        global.Midi = mockMidi;
        jest.useRealTimers();
    });

    it("writes the tempo and meter, so a quarter note lasts one beat", () => {
        const meter = [3, 4];
        const midi = exportMidi({
            0: [note("G4", 4, 90, meter), note("A4", 4, 90, meter), note("B4", 4, 90, meter)]
        });

        // MIDI stores a tempo in whole microseconds per beat.
        expect(midi.header.tempos.map(t => [t.ticks, Math.round(t.bpm)])).toEqual([[0, 90]]);
        expect(midi.header.timeSignatures.map(t => [t.ticks, t.timeSignature])).toEqual([
            [0, [3, 4]]
        ]);
        expect(noteTicks(midi, "Track 1 - guitar")).toEqual([
            [0, 480],
            [480, 480],
            [960, 480]
        ]);
    });

    it("writes a tempo change inside a note at the second it happens", () => {
        const meter = [4, 4];
        const inner = (name, bpm, innerMeter) => ({ ...note(name, 4, bpm, innerMeter), depth: 1 });
        const midi = exportMidi({
            // A half note at 60 bpm holding a quarter note at 120 bpm, then one at 240 in 3/4.
            0: [
                inner("C4", 120, meter),
                inner("D4", 240, [3, 4]),
                { ...note("A4", 2, 60, meter), depth: 0 }
            ]
        });

        const ticksAt = seconds => midi.header.secondsToTicks(seconds);
        expect(midi.header.tempos.map(t => [t.ticks, Math.round(t.bpm)])).toEqual([
            [0, 120],
            [ticksAt(0.5), 240]
        ]);
        expect(midi.header.timeSignatures.map(t => [t.ticks, t.timeSignature])).toEqual([
            [0, [4, 4]],
            [ticksAt(0.5), [3, 4]]
        ]);
        expect(midi.header.tempos[1].time).toBeCloseTo(0.5);
    });

    it("keeps staccato notes inside a Note short and on time", () => {
        // Note 1/2 { Staccato 1/32 { C 1/8, D 1/8 } }, then G 1/4.
        const inner = name => ({ ...note(name, 8, 90, [4, 4]), depth: 1, sounding: 1 / 4 });
        const midi = exportMidi({
            0: [inner("C4"), inner("D4"), note("A4", 2, 90, [4, 4]), note("G4", 4, 90, [4, 4])]
        });

        expect(noteTicks(midi, "Track 1 - guitar")).toEqual([
            [0, 60],
            [0, 960],
            [240, 60],
            [960, 480]
        ]);
    });

    it("writes a tempo change where it happens", () => {
        const meter = [4, 4];
        const midi = exportMidi({
            0: [
                note("G4", 4, 90, meter),
                note("A4", 4, 90, meter),
                note("B4", 4, 180, meter),
                note("C5", 4, 180, meter)
            ]
        });

        expect(midi.header.tempos.map(t => [t.ticks, Math.round(t.bpm)])).toEqual([
            [0, 90],
            [960, 180]
        ]);
        expect(noteTicks(midi, "Track 1 - guitar")).toEqual([
            [0, 480],
            [480, 480],
            [960, 480],
            [1440, 480]
        ]);
        // The notes still play at the project's tempo.
        const seconds = midi.tracks
            .find(track => track.name === "Track 1 - guitar")
            .notes.map(n => n.time);
        expect(seconds[2]).toBeCloseTo(4 / 3, 5);
        expect(seconds[3]).toBeCloseTo(4 / 3 + 1 / 3, 5);
    });

    it("writes a meter change from 3/4 to 6/8 where it happens", () => {
        const midi = exportMidi({
            0: [
                ...Array(3).fill(note("G4", 4, 90, [3, 4])),
                ...Array(6).fill(note("A4", 8, 90, [6, 8]))
            ]
        });

        expect(midi.header.timeSignatures.map(t => [t.ticks, t.timeSignature])).toEqual([
            [0, [3, 4]],
            [1440, [6, 8]]
        ]);
        expect(noteTicks(midi, "Track 1 - guitar").slice(3, 5)).toEqual([
            [1440, 240],
            [1680, 240]
        ]);
    });

    it("writes no time signature for a meter MIDI cannot hold, but still the tempo", () => {
        const midi = exportMidi({
            0: [note("G4", 4, 120, [5, 3]), note("A4", 4, 120, undefined)]
        });

        expect(midi.header.timeSignatures).toEqual([]);
        expect(midi.header.tempos.map(t => [t.ticks, Math.round(t.bpm)])).toEqual([[0, 120]]);
        expect(noteTicks(midi, "Track 1 - guitar")).toEqual([
            [0, 480],
            [480, 480]
        ]);
    });

    it("takes the tempo from the first track and keeps other tracks at their own timing", () => {
        const midi = exportMidi({
            0: [note("G4", 4, 90, [4, 4]), note("A4", 4, 90, [4, 4])],
            1: [note("C4", 4, 180, [4, 4]), note("D4", 4, 180, [4, 4])]
        });

        expect(midi.header.tempos.map(t => [t.ticks, Math.round(t.bpm)])).toEqual([[0, 90]]);
        const seconds = midi.tracks
            .find(track => track.name === "Track 2 - guitar")
            .notes.map(n => n.time);
        expect(seconds[0]).toBeCloseTo(0, 5);
        expect(seconds[1]).toBeCloseTo(1 / 3, 5);
    });

    it("takes the tempo from the first track with notes, not one with only rests", () => {
        const midi = exportMidi({
            0: [note("R", 4, 120, [3, 4]), note("R", 4, 120, [3, 4])],
            1: [note("G4", 4, 90, [4, 4]), note("A4", 4, 90, [4, 4])],
            2: [{ ...note("C2", 4, 60, [2, 4]), drum: "kick drum" }]
        });

        expect(midi.header.tempos.map(t => [t.ticks, Math.round(t.bpm)])).toEqual([[0, 90]]);
        expect(midi.header.timeSignatures.map(t => [t.ticks, t.timeSignature])).toEqual([
            [0, [4, 4]]
        ]);
        expect(noteTicks(midi, "Track 2 - guitar")).toEqual([
            [0, 480],
            [480, 480]
        ]);
    });

    it("takes the tempo from a track with only drums", () => {
        const midi = exportMidi({
            0: [{ ...note("C2", 4, 60, [2, 4]), drum: "kick drum" }],
            1: [note("G4", 4, 90, [4, 4])]
        });

        expect(midi.header.tempos.map(t => [t.ticks, Math.round(t.bpm)])).toEqual([[0, 60]]);
        expect(midi.header.timeSignatures.map(t => [t.ticks, t.timeSignature])).toEqual([
            [0, [2, 4]]
        ]);
    });

    it("writes neither tempo nor time signature when no note is written", () => {
        const midi = exportMidi({
            0: [
                note("G4", 0, 90, [4, 4]),
                { ...note("A4", 4, 90, [4, 4]), note: [] },
                // A note value so small that the note would last forever.
                note("B4", Number.MIN_VALUE, 90, [4, 4])
            ]
        });

        expect(midi.header.tempos).toEqual([]);
        expect(midi.header.timeSignatures).toEqual([]);
        expect(midi.tracks.every(track => track.notes.length === 0)).toBe(true);
    });
});

describe("afterSaveMIDI velocity", () => {
    const { Midi: ToneMidi } = require("@tonejs/midi");
    let mockMidi;
    let instance;
    let exported;

    // Exports the notes through the real MIDI library and reads the file back.
    const exportMidi = data => {
        instance.activity.logo._midiData = data;
        instance.afterSaveMIDI();
        jest.runAllTimers();
        return new ToneMidi(exported);
    };

    const note = (name, volume, drum) => ({
        note: [name],
        duration: 4,
        bpm: 90,
        instrument: "guitar",
        meter: [4, 4],
        drum: drum ? [drum] : null,
        volume
    });

    // The MIDI velocity (1 to 127) of each note in a track.
    const velocities = (midi, trackName) =>
        midi.tracks
            .find(track => track.name === trackName)
            .notes.map(n => Math.round(n.velocity * 127));

    beforeEach(() => {
        jest.useFakeTimers();
        mockMidi = global.Midi;
        global.Midi = class extends ToneMidi {
            toArray() {
                exported = super.toArray();
                return exported;
            }
        };
        const activity = { logo: {}, save: { download: jest.fn() } };
        instance = new SaveInterface(activity);
        instance.activity = activity;
        global.URL.createObjectURL = jest.fn(() => "mockURL");
        global.getMidiInstrument = jest.fn(() => ({ default: 0, guitar: 25 }));
        global.getMidiDrum = jest.fn(() => ({ "snare drum": 38 }));
    });

    afterEach(() => {
        global.Midi = mockMidi;
        jest.useRealTimers();
    });

    it("writes each note at the volume it plays at", () => {
        const midi = exportMidi({
            0: [
                note("A4", { note: 10, drums: {} }),
                note("B4", { note: 50, drums: {} }),
                note("C5", { note: 100, drums: {} })
            ]
        });

        expect(velocities(midi, "Track 1 - guitar")).toEqual([13, 64, 127]);
    });

    it("keeps the volume of notes with double and triple sharps", () => {
        const savedParseNoteString = global.parseNoteString;
        global.parseNoteString = jest.fn(() => ["D###", 4]);
        let midi;
        try {
            midi = exportMidi({
                0: [note("D##4", { note: 50, drums: {} }), note("D###4", { note: 10, drums: {} })]
            });
        } finally {
            global.parseNoteString = savedParseNoteString;
        }

        const track = midi.tracks.find(t => t.name === "Track 1 - guitar");
        expect(track.notes.map(n => n.name)).toEqual(["E4", "F4"]);
        expect(velocities(midi, "Track 1 - guitar")).toEqual([64, 13]);
    });

    it("writes each drum at its own volume", () => {
        const midi = exportMidi({
            0: [
                note("R", { note: 50, drums: { "snare drum": 20 } }, "snare drum"),
                note("R", { note: 50, drums: { "snare drum": 90 } }, "snare drum")
            ]
        });

        expect(velocities(midi, "Track 1 - snare drum")).toEqual([25, 114]);
    });

    it("keeps a silent note at the lowest velocity and caps a loud one", () => {
        const midi = exportMidi({
            0: [note("A4", { note: 0, drums: {} }), note("B4", { note: 140, drums: {} })]
        });

        expect(velocities(midi, "Track 1 - guitar")).toEqual([1, 127]);
    });

    it.each([[NaN], [Infinity], [null], ["50"]])(
        "writes the former velocities for a recorded volume of %p",
        volume => {
            const midi = exportMidi({
                0: [
                    note("A4", { note: volume, drums: {} }),
                    note("R", { note: 50, drums: { "snare drum": volume } }, "snare drum")
                ]
            });

            expect(velocities(midi, "Track 1 - guitar")).toEqual([101]);
            expect(velocities(midi, "Track 1 - snare drum")).toEqual([114]);
        }
    );

    it("keeps a negative volume at the lowest velocity", () => {
        const midi = exportMidi({
            0: [
                note("A4", { note: -20, drums: {} }),
                note("R", { note: 50, drums: { "snare drum": -5 } }, "snare drum")
            ]
        });

        expect(velocities(midi, "Track 1 - guitar")).toEqual([1]);
        expect(velocities(midi, "Track 1 - snare drum")).toEqual([1]);
    });

    it("writes the former velocities when no volume was recorded", () => {
        const midi = exportMidi({
            0: [note("A4", undefined), note("R", { note: 50, drums: {} }, "snare drum")]
        });

        expect(velocities(midi, "Track 1 - guitar")).toEqual([101]);
        expect(velocities(midi, "Track 1 - snare drum")).toEqual([114]);
    });
});

describe("afterSaveMIDI instrument channels", () => {
    const { Midi: ToneMidi } = require("@tonejs/midi");
    let mockMidi;
    let instance;
    let written;
    let bytes;

    // Exports the notes and returns the tracks as they were built. Reading the file back
    // drops the channel of a track with no notes, so the file is checked against the
    // built tracks only for the tracks that have notes.
    const exportMidi = data => {
        instance.activity.logo._midiData = data;
        instance.afterSaveMIDI();
        jest.runAllTimers();
        const noteTracks = midi =>
            midi.tracks
                .filter(t => t.notes.length > 0)
                .map(t => [t.name, t.channel, t.instrument.number, t.notes.length]);
        expect(noteTracks(new ToneMidi(bytes))).toEqual(noteTracks(written));
        return written;
    };

    const note = (name, instrument, drum) => ({
        note: [name],
        duration: 4,
        bpm: 90,
        instrument,
        drum
    });

    // The channel and instrument of every track, as [channel, program], in track order.
    // The encoder writes one program change per track with these.
    const programs = midi => midi.tracks.map(t => [t.channel, t.instrument.number]);

    // A channel plays one instrument at a time, so no channel may carry two.
    const expectOneProgramPerChannel = midi => {
        const byChannel = new Map();
        programs(midi).forEach(([channel, program]) => {
            if (!byChannel.has(channel)) byChannel.set(channel, new Set());
            byChannel.get(channel).add(program);
        });
        byChannel.forEach(set => expect(set.size).toBe(1));
    };

    const track = (midi, name) => midi.tracks.find(t => t.name === name);

    beforeEach(() => {
        jest.useFakeTimers();
        mockMidi = global.Midi;
        global.Midi = class extends ToneMidi {
            toArray() {
                written = this;
                bytes = super.toArray();
                return bytes;
            }
        };
        const activity = { logo: {}, save: { download: jest.fn() } };
        instance = new SaveInterface(activity);
        instance.activity = activity;
        global.URL.createObjectURL = jest.fn(() => "mockURL");
        global.getMidiInstrument = jest.fn(() => ({
            default: 0,
            piano: 0,
            guitar: 24,
            flute: 73
        }));
        global.getMidiDrum = jest.fn(() => ({ "snare drum": 38 }));
    });

    afterEach(() => {
        global.Midi = mockMidi;
        jest.useRealTimers();
    });

    it("gives two mice playing different instruments their own channels", () => {
        const midi = exportMidi({
            0: [note("C4", "guitar"), note("E4", "guitar")],
            1: [note("G4", "flute"), note("A4", "flute")]
        });

        const guitar = track(midi, "Track 1 - guitar");
        const flute = track(midi, "Track 2 - flute");
        expect(guitar.channel).not.toBe(flute.channel);
        expect([guitar.instrument.number, flute.instrument.number]).toEqual([24, 73]);
        expect([guitar.channel, flute.channel]).not.toContain(9);
        expectOneProgramPerChannel(midi);
    });

    it("gives each instrument of one mouse its own channel", () => {
        const midi = exportMidi({ 0: [note("C4", "guitar"), note("D4", "flute")] });

        expect(track(midi, "Track 1 - guitar").channel).not.toBe(
            track(midi, "Track 1 - flute").channel
        );
        expectOneProgramPerChannel(midi);
    });

    it("lets the empty track of each mouse repeat its first part's instrument", () => {
        const midi = exportMidi({
            0: [note("C4", "guitar")],
            1: [note("R", "flute", "snare drum")]
        });

        expect([track(midi, "Track 1").channel, track(midi, "Track 1").instrument.number]).toEqual([
            track(midi, "Track 1 - guitar").channel,
            24
        ]);
        expect(track(midi, "Track 2").channel).toBe(9);
        expect(track(midi, "Track 2 - snare drum").channel).toBe(9);
        expectOneProgramPerChannel(midi);
    });

    it("puts the empty track of a mouse with no notes on the drum channel", () => {
        const midi = exportMidi({ 0: [note("C4", "flute")], 1: [] });

        expect(track(midi, "Track 2").channel).toBe(9);
        expectOneProgramPerChannel(midi);
    });

    it("shares a channel between parts that play the same instrument", () => {
        const midi = exportMidi({
            0: [note("C4", "guitar")],
            1: [note("E4", "guitar")]
        });

        expect(track(midi, "Track 1 - guitar").channel).toBe(
            track(midi, "Track 2 - guitar").channel
        );
    });

    it("reuses the melodic channels after 15 instruments, never the drum channel", () => {
        const instruments = {};
        const data = {};
        for (let i = 0; i < 16; i++) {
            instruments[`instrument ${i}`] = i + 1;
            data[i] = [note("C4", `instrument ${i}`)];
        }
        global.getMidiInstrument = jest.fn(() => ({ default: 0, ...instruments }));

        const midi = exportMidi(data);
        const channels = [...Array(16).keys()].map(
            i => track(midi, `Track ${i + 1} - instrument ${i}`).channel
        );

        expect(channels).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 0]);
    });
});

describe("afterSaveMIDI key signatures", () => {
    const { Midi: ToneMidi } = require("@tonejs/midi");
    const { parseMidi } = require("midi-file");
    let mockMidi;
    let mockBlob;
    let instance;
    let written;
    let saved;

    // Exports the notes through the real MIDI library and returns the file that is saved.
    const exportMidi = data => {
        instance.activity.logo._midiData = data;
        instance.afterSaveMIDI();
        jest.runAllTimers();
        return saved;
    };

    const note = (name, key, meter = [4, 4]) => ({
        note: [name],
        duration: 4,
        bpm: 90,
        instrument: "guitar",
        meter,
        key
    });

    // The key signature events in the first track, as [ticks, sharps, minor].
    const keyEvents = file => {
        let ticks = 0;
        return parseMidi(file)
            .tracks[0].map(event => {
                ticks += event.deltaTime;
                return { ...event, ticks };
            })
            .filter(event => event.type === "keySignature")
            .map(event => [event.ticks, event.key, event.scale === 1]);
    };

    beforeEach(() => {
        jest.useFakeTimers();
        mockMidi = global.Midi;
        mockBlob = global.Blob;
        global.Midi = class extends ToneMidi {
            toArray() {
                written = super.toArray();
                return written;
            }
        };
        global.Blob = class {
            constructor(parts) {
                saved = parts[0];
            }
        };
        const activity = { logo: {}, save: { download: jest.fn() } };
        instance = new SaveInterface(activity);
        instance.activity = activity;
        global.URL.createObjectURL = jest.fn(() => "mockURL");
        global.getMidiInstrument = jest.fn(() => ({ default: 0, guitar: 25 }));
        global.getMidiDrum = jest.fn(() => ({}));
    });

    afterEach(() => {
        global.Midi = mockMidi;
        global.Blob = mockBlob;
        jest.useRealTimers();
    });

    it("writes the key, so the file reads back in F major", () => {
        const file = exportMidi({ 0: [note("A4", "F major"), note("B♭4", "F major")] });

        expect(keyEvents(file)).toEqual([[0, -1, false]]);
        expect(new ToneMidi(file).header.keySignatures).toEqual([
            { key: "F", scale: "major", ticks: 0 }
        ]);
    });

    it("writes a key change where it happens", () => {
        const file = exportMidi({
            0: [
                note("C4", "C major"),
                note("D4", "C major"),
                note("D♭4", "B♭ minor"),
                note("F4", "B♭ minor")
            ]
        });

        expect(keyEvents(file)).toEqual([
            [0, 0, false],
            [960, -5, true]
        ]);
    });

    it("keeps the notes, tempo and meter of the file", () => {
        const file = exportMidi({
            0: [note("A4", "A major", [3, 4]), note("C#5", "A major", [3, 4])]
        });
        const midi = new ToneMidi(file);

        expect(keyEvents(file)).toEqual([[0, 3, false]]);
        expect(midi.header.tempos.map(t => Math.round(t.bpm))).toEqual([90]);
        expect(midi.header.timeSignatures.map(t => t.timeSignature)).toEqual([[3, 4]]);
        expect(midi.tracks.find(t => t.name === "Track 1 - guitar").notes.map(n => n.name)).toEqual(
            ["A4", "C#5"]
        );
        // Only the first track changed.
        expect(parseMidi(file).tracks.slice(1)).toEqual(parseMidi(written).tracks.slice(1));
    });

    it("writes the file unchanged when no note has a key", () => {
        const file = exportMidi({ 0: [note("A4", undefined), note("B4", undefined)] });

        expect(file).toBe(written);
        expect(keyEvents(file)).toEqual([]);
    });

    it("takes the key from the first mouse that plays pitches, not one with only drums", () => {
        const drum = { ...note("R", "C major", [3, 4]), drum: "kick drum" };
        const file = exportMidi({
            0: [drum, drum],
            1: [note("A4", "F major"), note("B♭4", "F major"), note("C5", "D minor")]
        });
        const midi = new ToneMidi(file);

        expect(keyEvents(file)).toEqual([
            [0, -1, false],
            [960, -1, true]
        ]);
        // The tempo and meter still come from the first mouse.
        expect(midi.header.timeSignatures.map(t => t.timeSignature)).toEqual([[3, 4]]);
    });

    it("writes no key signature when only drums play", () => {
        const drum = { ...note("R", "F major"), drum: "kick drum" };
        const file = exportMidi({ 0: [drum, drum] });

        expect(file).toBe(written);
        expect(keyEvents(file)).toEqual([]);
    });

    it("writes no key signature for a mode that has none", () => {
        const file = exportMidi({
            0: [note("C4", "C chromatic"), note("D4", "D dorian"), note("E4", "C chromatic")]
        });

        expect(keyEvents(file)).toEqual([[480, 0, false]]);
    });
});

describe("keySignatureForMidi", () => {
    it.each([
        ["C major", { sharps: 0, minor: false }],
        ["G major", { sharps: 1, minor: false }],
        ["C♯ major", { sharps: 7, minor: false }],
        ["Bb major", { sharps: -2, minor: false }],
        ["E♭ minor", { sharps: -6, minor: true }],
        ["G♯ minor", { sharps: 5, minor: true }],
        ["A harmonic minor", { sharps: 0, minor: true }],
        ["C natural minor", { sharps: -3, minor: true }],
        ["D jazz minor", { sharps: -1, minor: true }],
        ["D dorian", { sharps: 0, minor: false }],
        ["F lydian", { sharps: 0, minor: false }],
        ["E phrygian", { sharps: 0, minor: false }]
    ])("reads %s", (key, signature) => {
        expect(keySignatureForMidi(key)).toEqual(signature);
    });

    it.each([["C chromatic"], ["G# major"], ["H major"], ["major"], [""], [undefined]])(
        "gives no key signature for %p",
        key => {
            expect(keySignatureForMidi(key)).toBeNull();
        }
    );
});

describe("addMidiKeySignatures", () => {
    const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 1, 1, 0xe0];
    const track = data => [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, data.length, ...data];

    it("leaves a file whose first track has a channel event unchanged", () => {
        const bytes = new Uint8Array([...header, ...track([0, 0x90, 60, 100, 0, 0xff, 0x2f, 0])]);
        expect(addMidiKeySignatures(bytes, [{ ticks: 0, sharps: 1, minor: false }])).toBe(bytes);
    });

    it("leaves a file with no track after the header unchanged", () => {
        const bytes = new Uint8Array([...header, 0x4d, 0x54, 0x68, 0x64]);
        expect(addMidiKeySignatures(bytes, [{ ticks: 0, sharps: 1, minor: false }])).toBe(bytes);
    });

    it("writes a key signature after a long delta time", () => {
        const bytes = new Uint8Array([...header, ...track([0, 0xff, 0x2f, 0])]);
        const result = addMidiKeySignatures(bytes, [{ ticks: 200000, sharps: -3, minor: true }]);

        expect(Array.from(result.subarray(header.length))).toEqual(
            track([0x8c, 0x9a, 0x40, 0xff, 0x59, 2, 0xfd, 1, 0, 0xff, 0x2f, 0])
        );
    });
});

describe("save artwork methods", () => {
    let instance;
    const mockActivity = { PlanetInterface: { getCurrentProjectName: jest.fn(() => "Test") } };

    // jsdom's Blob has no text(), so read it back with a FileReader.
    const readBlob = blob =>
        new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsText(blob);
        });

    beforeEach(() => {
        instance = new SaveInterface(mockActivity);
        document.body.innerHTML = `
            <canvas id="overlayCanvas"></canvas>
        `;
        docById.mockImplementation(id => document.getElementById(id));
        global.URL.createObjectURL = jest.fn(() => "blob:mock-svg");
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it("should call doSVG and download the SVG file", () => {
        const mockDoSVG = jest.fn(() => "<svg>Mock SVG</svg>");
        global.doSVG = mockDoSVG;
        const activity = {
            save: {
                download: mockDownload
            },
            canvas: { width: 500, height: 500 },
            turtleBlocksScale: 1,
            logo: "mockLogo",
            turtles: "mockTurtles"
        };

        instance.saveSVG(activity);
        expect(mockDoSVG).toHaveBeenCalledWith(
            activity.canvas,
            activity.logo,
            activity.turtles,
            activity.canvas.width,
            activity.canvas.height,
            1.0
        );
        expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
        expect(mockDownload).toHaveBeenCalledWith("svg", "blob:mock-svg", null);
    });

    it("should size the SVG in CSS pixels at device pixel ratio 2", () => {
        const mockDoSVG = jest.fn(() => "<svg>Mock SVG</svg>");
        global.doSVG = mockDoSVG;
        // A 500x500 CSS canvas with a 1000x1000 backing store.
        const activity = {
            save: {
                download: mockDownload
            },
            canvas: { width: 1000, height: 1000 },
            turtleBlocksScale: 2,
            logo: "mockLogo",
            turtles: "mockTurtles"
        };

        instance.saveSVG(activity);
        expect(mockDoSVG).toHaveBeenCalledWith(
            activity.canvas,
            activity.logo,
            activity.turtles,
            500,
            500,
            1.0
        );
    });

    it("should keep the whole SVG when it has '#' colours", async () => {
        const svgData =
            '<svg><rect fill="#ffffff"/><text fill="#ff0031">C#</text>' +
            '<path d="M 0,0 10,10 " /></svg>';
        global.doSVG = jest.fn(() => svgData);
        const activity = {
            save: {
                download: mockDownload
            },
            canvas: { width: 500, height: 500 },
            turtleBlocksScale: 1,
            logo: "mockLogo",
            turtles: "mockTurtles"
        };

        instance.saveSVG(activity);
        const blob = URL.createObjectURL.mock.calls[0][0];
        expect(blob.type).toBe("image/svg+xml;charset=utf-8");
        expect(await readBlob(blob)).toBe(svgData);
    });

    it("should save the SVG under a given file name", () => {
        global.doSVG = jest.fn(() => "<svg>Mock SVG</svg>");
        const activity = {
            save: {
                download: mockDownload
            },
            canvas: { width: 500, height: 500 },
            turtleBlocksScale: 1,
            logo: "mockLogo",
            turtles: "mockTurtles"
        };

        instance.saveSVG(activity, "drawing.svg");
        expect(mockDownload).toHaveBeenCalledWith("svg", "blob:mock-svg", "drawing.svg");
    });

    it("should call toDataURL and download the PNG file", () => {
        const mockCanvas = { toDataURL: jest.fn(() => "data:image/png;base64,mockdata") };
        global.docById = jest.fn(() => mockCanvas);
        const activity = {
            save: {
                download: mockDownload
            }
        };
        instance.savePNG(activity);

        expect(mockCanvas.toDataURL).toHaveBeenCalledWith("image/png");
        expect(mockDownload).toHaveBeenCalledWith("png", "data:image/png;base64,mockdata", null);
    });

    it("should call printBlockSVG and download the SVG file", async () => {
        const mockPrintBlockSVG = jest.fn(
            () => "<svg>" + encodeURIComponent('<rect fill="#ffffff"/></svg>')
        );
        const activity = {
            save: {
                download: mockDownload
            },
            printBlockSVG: mockPrintBlockSVG
        };
        instance.saveBlockArtwork(activity);

        expect(mockPrintBlockSVG).toHaveBeenCalled();
        expect(mockDownload).toHaveBeenCalledWith("svg", "blob:mock-svg", null);
        const blob = URL.createObjectURL.mock.calls[0][0];
        expect(await readBlob(blob)).toBe('<svg><rect fill="#ffffff"/></svg>');
    });

    it("should call printBlockPNG and download the PNG file", async () => {
        const mockPrintBlockPNG = jest.fn(() => Promise.resolve("data:image/png;base64,mockdata"));
        const activity = {
            save: {
                download: mockDownload
            },
            printBlockPNG: mockPrintBlockPNG
        };
        await instance.saveBlockArtworkPNG(activity);

        expect(mockPrintBlockPNG).toHaveBeenCalled();
        expect(mockDownload).toHaveBeenCalledWith("png", "data:image/png;base64,mockdata", null);
    });
});

describe("saveWAV & saveABC methods", () => {
    let instance;
    const mockActivity = { PlanetInterface: { getCurrentProjectName: jest.fn(() => "Test") } };

    beforeEach(() => {
        instance = new SaveInterface(mockActivity);
        global._ = jest.fn(key => key);
        global.ABCHEADER = "X:1\nT:Music Blocks composition\nC:Mr. Mouse\nL:1/16\nM:C\n";
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it("should start audio recording and update UI", () => {
        const mockSetupRecorder = jest.fn();
        const mockStartRecording = jest.fn();
        const mockTextMsg = jest.fn();

        const activity = {
            logo: {
                recording: false,
                synth: {
                    setupRecorder: mockSetupRecorder,
                    recorder: { start: mockStartRecording }
                },
                runLogoCommands: mockRunLogoCommands
            },
            textMsg: mockTextMsg
        };

        instance.saveWAV(activity);

        expect(document.body.style.cursor).toBe("wait");
        expect(activity.logo.recording).toBe(true);
        expect(mockSetupRecorder).toHaveBeenCalled();
        expect(mockStartRecording).toHaveBeenCalled();
        expect(mockRunLogoCommands).toHaveBeenCalled();
        expect(mockTextMsg).toHaveBeenCalledWith("Your recording is in progress.");
    });

    it("should prepare and run ABC notation commands", () => {
        const activity = {
            logo: {
                runningAbc: false,
                notationOutput: "",
                notationNotes: {},
                recordingBuffer: {
                    hasData: false,
                    notationOutput: "",
                    notationNotes: {}
                },
                notation: {
                    notationStaging: {},
                    notationDrumStaging: {}
                },
                runLogoCommands: mockRunLogoCommands
            },
            turtles: {
                turtleList: [{ painter: { doClear: jest.fn() } }],
                getTurtleCount: jest.fn(() => 1),
                getTurtle: function (index) {
                    return this.turtleList[index];
                }
            }
        };

        instance.saveAbc(activity);

        expect(document.body.style.cursor).toBe("wait");
        expect(activity.logo.runningAbc).toBe(true);
        expect(mockRunLogoCommands).toHaveBeenCalled();
    });

    it("should not crash when already recording", () => {
        const activity = {
            logo: {
                recording: true,
                synth: {
                    setupRecorder: jest.fn(),
                    recorder: { start: jest.fn() }
                },
                runLogoCommands: jest.fn()
            },
            textMsg: jest.fn()
        };

        instance.saveWAV(activity);
        expect(activity.logo.recording).toBe(true);
    });

    it("should show progress toast in saveWAV when recording continues", () => {
        const activity = {
            logo: {
                recording: false,
                synth: {
                    setupRecorder: jest.fn(),
                    recorder: { start: jest.fn() }
                },
                runLogoCommands: jest.fn()
            },
            textMsg: jest.fn()
        };

        instance.saveWAV(activity);
        expect(activity.logo.recording).toBe(true);
        expect(activity.textMsg).toHaveBeenCalled();
    });

    it("should not show progress toast in saveWAV when runLogoCommands cancels recording", () => {
        const activity = {
            logo: {
                recording: false,
                synth: {
                    setupRecorder: jest.fn(),
                    recorder: { start: jest.fn() }
                },
                runLogoCommands: jest.fn(() => {
                    activity.logo.recording = false;
                })
            },
            textMsg: jest.fn()
        };

        instance.saveWAV(activity);
        expect(activity.logo.recording).toBe(false);
        expect(activity.textMsg).not.toHaveBeenCalled();
    });

    it("should reset state and show errorMsg when recorder startup throws in saveWAV", () => {
        const mockAbort = jest.fn();
        const activity = {
            logo: {
                recording: false,
                synth: {
                    setupRecorder: jest.fn(() => {
                        throw new Error("AudioContext blocked");
                    }),
                    abortRecorder: mockAbort,
                    recorder: { state: "recording" }
                },
                runLogoCommands: jest.fn()
            },
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };

        instance.saveWAV(activity);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.logo.recording).toBe(false);
        expect(mockAbort).toHaveBeenCalled();
        expect(activity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Failed to generate audio. AudioContext blocked")
        );
        expect(activity.textMsg).not.toHaveBeenCalled();
    });

    it("should reset state and show errorMsg when recorder.start throws in saveWAV", () => {
        const mockAbort = jest.fn();
        const activity = {
            logo: {
                recording: false,
                synth: {
                    setupRecorder: jest.fn(),
                    recorder: {
                        start: jest.fn(() => {
                            throw new Error("Start failure");
                        }),
                        state: "recording"
                    },
                    abortRecorder: mockAbort
                },
                runLogoCommands: jest.fn()
            },
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };

        instance.saveWAV(activity);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.logo.recording).toBe(false);
        expect(activity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("Start failure"));
        expect(activity.textMsg).not.toHaveBeenCalled();
    });

    it("should reset state and show errorMsg when runLogoCommands throws after start succeeds in saveWAV", () => {
        const mockAbort = jest.fn();
        let startCalled = false;
        const activity = {
            logo: {
                recording: false,
                synth: {
                    setupRecorder: jest.fn(),
                    recorder: {
                        start: jest.fn(() => {
                            startCalled = true;
                        }),
                        state: "recording"
                    },
                    abortRecorder: mockAbort
                },
                runLogoCommands: jest.fn(() => {
                    expect(startCalled).toBe(true);
                    throw new Error("Execution failure");
                })
            },
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };

        instance.saveWAV(activity);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.logo.recording).toBe(false);
        expect(activity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Execution failure")
        );
        expect(activity.textMsg).not.toHaveBeenCalled();
    });

    it("should not throw and ignore abort failure when abortRecorder throws after setupRecorder throws in saveWAV", () => {
        const hadDebugLog = Object.prototype.hasOwnProperty.call(global, "debugLog");
        const prevDebugLog = global.debugLog;
        global.debugLog = jest.fn();
        const activity = {
            logo: {
                recording: false,
                synth: {
                    setupRecorder: jest.fn(() => {
                        throw new Error("Setup failure");
                    }),
                    abortRecorder: jest.fn(() => {
                        throw new Error("Abort failure");
                    }),
                    recorder: { state: "recording" }
                },
                runLogoCommands: jest.fn()
            },
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };

        try {
            expect(() => instance.saveWAV(activity)).not.toThrow();
            expect(document.body.style.cursor).toBe("default");
            expect(activity.logo.recording).toBe(false);
            expect(global.debugLog).toHaveBeenCalledWith(
                "Could not abort recorder after start failure:",
                expect.any(Error)
            );
            expect(activity.errorMsg).toHaveBeenCalledWith(
                expect.stringContaining("Setup failure")
            );
            expect(activity.errorMsg).not.toHaveBeenCalledWith(
                expect.stringContaining("Abort failure")
            );
            expect(activity.textMsg).not.toHaveBeenCalled();
        } finally {
            if (hadDebugLog) {
                global.debugLog = prevDebugLog;
            } else {
                delete global.debugLog;
            }
        }
    });

    it("should handle empty turtle list in saveAbc", () => {
        const activity = {
            logo: {
                runningAbc: false,
                recordingBuffer: { hasData: false },
                notation: {
                    notationStaging: {},
                    notationDrumStaging: {}
                },
                runLogoCommands: jest.fn()
            },
            turtles: {
                turtleList: [],
                getTurtleCount: jest.fn(() => 0),
                getTurtle: jest.fn()
            }
        };
        instance.saveAbc(activity);
        expect(activity.logo.runningAbc).toBe(true);
    });

    it("should encode and download ABC notation output and clear notation output/buffer", () => {
        const mockSaveAbcOutput = jest.fn(() => "mock_abc_data");

        global.saveAbcOutput = mockSaveAbcOutput;

        const activity = {
            save: {
                download: mockDownload
            },
            logo: {
                notationOutput: "previous_abc_output",
                recordingBuffer: {
                    hasData: true
                }
            }
        };

        instance.afterSaveAbc.call({ activity });

        expect(mockSaveAbcOutput).toHaveBeenCalledWith(activity);
        expect(mockDownload).toHaveBeenCalledWith("abc", "data:text;utf8,mock_abc_data", null);
        expect(activity.logo.notationOutput).toBe("");
        expect(activity.logo.recordingBuffer.hasData).toBe(false);
    });

    it("shows a warning when ABC export rounds a Hertz pitch", () => {
        const download = jest.fn((extension, dataurl, filename, onSuccess) => onSuccess());
        const activity = {
            save: { download },
            textMsg: jest.fn(),
            logo: { abcExportWarnings: ["445 Hz was rounded to A4 (+19.6 cents)"] }
        };
        global.saveAbcOutput = jest.fn(() => "mock_abc_data");

        instance.afterSaveAbc.call({ activity });

        expect(activity.textMsg).toHaveBeenCalledWith(
            "ABC export rounded one or more Hertz pitches to the nearest note.",
            5000
        );
    });

    it("does not show a warning when the ABC download is cancelled", () => {
        const activity = {
            save: { download: jest.fn() },
            textMsg: jest.fn(),
            logo: { abcExportWarnings: ["445 Hz was rounded to A4 (+19.6 cents)"] }
        };
        global.saveAbcOutput = jest.fn(() => "mock_abc_data");

        instance.afterSaveAbc.call({ activity });

        expect(activity.textMsg).not.toHaveBeenCalled();
    });

    it("should save ABC notation under the file name it is given", () => {
        global.saveAbcOutput = jest.fn(() => "mock_abc_data");
        const activity = { save: { download: mockDownload } };

        instance.afterSaveAbc.call({ activity }, "mysong.abc");

        expect(mockDownload).toHaveBeenLastCalledWith(
            "abc",
            "data:text;utf8,mock_abc_data",
            "mysong.abc"
        );
    });
});

describe("beforeunload warning", () => {
    it("should trigger beforeunload warning when unsaved changes exist", () => {
        let savedHandler;

        const mockOn = jest.fn((event, handler) => {
            if (event === "beforeunload") {
                savedHandler = handler;
            }
        });

        global.jQuery = jest.fn(() => ({
            on: mockOn,
            trigger: jest.fn()
        }));

        const instance = new SaveInterface({ beginnerMode: false });

        instance.PlanetInterface = {
            getTimeLastSaved: () => 100
        };
        instance.timeLastSaved = 0;

        const preventDefault = jest.fn();

        savedHandler({ preventDefault });

        expect(preventDefault).toHaveBeenCalled();
    });

    it("should check the active Planet project save time before unloading", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        const instance = new SaveInterface({
            beginnerMode: false,
            planet: {
                getTimeLastSaved: () => 100
            }
        });
        instance.timeLastSaved = 0;

        const preventDefault = jest.fn();
        savedHandler({ preventDefault });

        expect(preventDefault).toHaveBeenCalled();
    });

    it("should initialize timeLastSaved from Planet and avoid false warnings before edits", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        const instance = new SaveInterface({
            beginnerMode: false,
            planet: {
                getTimeLastSaved: () => -1
            }
        });

        expect(instance.timeLastSaved).toBe(-1);

        const preventDefault = jest.fn();
        savedHandler({ preventDefault });

        expect(preventDefault).not.toHaveBeenCalled();
    });

    it("should not trigger beforeunload warning after a successful save marks the workspace clean", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        let planetTime = -1;
        let currentExport = '[{"name":"start"}]';
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => currentExport,
            planet: {
                getTimeLastSaved: () => planetTime
            }
        });

        // Simulate successful save advancing Planet's TimeLastSaved.
        planetTime = 1700000000000;
        instance.markSaved(currentExport);

        const preventDefault = jest.fn();
        savedHandler({ preventDefault });
        expect(preventDefault).not.toHaveBeenCalled();

        // Background thumbnail save advancing TimeLastSaved keeps workspace clean.
        planetTime = 1700000000500;
        instance.syncTimeLastSaved();

        savedHandler({ preventDefault });
        expect(preventDefault).not.toHaveBeenCalled();
    });

    it("should trigger beforeunload warning when workspace changes occur after saving", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        let planetTime = 1000;
        let currentExport = '[{"name":"start"}]';
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => currentExport,
            planet: {
                getTimeLastSaved: () => planetTime
            }
        });

        instance.markSaved(currentExport);
        currentExport = '[{"name":"start"},{"name":"forward"}]';

        const preventDefault = jest.fn();
        savedHandler({ preventDefault });

        expect(preventDefault).toHaveBeenCalled();
    });

    it("should trigger beforeunload warning when a save fails", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        const currentExport = '[{"name":"start"}]';
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => currentExport,
            planet: {
                getTimeLastSaved: () => 1000
            }
        });

        instance.markSaved(currentExport);
        instance.markSaveFailed();

        const preventDefault = jest.fn();
        savedHandler({ preventDefault });
        expect(preventDefault).toHaveBeenCalled();

        // Subsequent successful save clears the error flag.
        instance.markSaved(currentExport);
        const preventDefaultAfterSave = jest.fn();
        savedHandler({ preventDefault: preventDefaultAfterSave });
        expect(preventDefaultAfterSave).not.toHaveBeenCalled();
    });

    it("should keep thumbnail timestamp sync without discarding newer unsaved edits", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        let planetTime = 1000;
        let currentExport = '[{"name":"start"}]';
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => currentExport,
            planet: {
                getTimeLastSaved: () => planetTime
            }
        });

        instance.markSaved(currentExport);
        // Edit occurs before async thumbnail write finishes.
        currentExport = '[{"name":"start"},{"name":"note"}]';
        planetTime = 1050;
        instance.syncTimeLastSaved();

        const preventDefault = jest.fn();
        savedHandler({ preventDefault });
        expect(preventDefault).toHaveBeenCalled();
    });

    it("detects edits before the first save using recorded starter baseline", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        let currentExport = '[{"name":"start"}]';
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => currentExport,
            planet: {
                getTimeLastSaved: () => -1
            }
        });

        const cleanPreventDefault = jest.fn();
        savedHandler({ preventDefault: cleanPreventDefault });
        expect(cleanPreventDefault).not.toHaveBeenCalled();

        currentExport = '[{"name":"start"},{"name":"note"}]';
        const dirtyPreventDefault = jest.fn();
        savedHandler({ preventDefault: dirtyPreventDefault });
        expect(dirtyPreventDefault).toHaveBeenCalled();
    });

    it("keeps recovered sessions marked unsaved until persisted even when timestamps match", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        let currentExport = '[{"name":"recovered"}]';
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => currentExport,
            planet: {
                getTimeLastSaved: () => 500
            }
        });

        // No _lastSavedData yet, matching Planet timestamp, marked explicitly dirty on recovery.
        instance.markUnsaved();
        expect(instance.hasUnsavedChanges()).toBe(true);

        const initialPreventDefault = jest.fn();
        savedHandler({ preventDefault: initialPreventDefault });
        expect(initialPreventDefault).toHaveBeenCalled();

        // Further workspace edits before Planet persistence stay detected.
        currentExport = '[{"name":"recovered"},{"name":"edit"}]';
        expect(instance.hasUnsavedChanges()).toBe(true);

        // Saving clears the dirty flag.
        instance.markSaved(currentExport);
        expect(instance.hasUnsavedChanges()).toBe(false);
    });

    it("fails safe to unsaved when prepareExport throws during comparison", () => {
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => {
                throw new Error("export failure");
            },
            planet: {
                getTimeLastSaved: () => 100
            }
        });
        instance.markSaved('[{"name":"start"}]');
        expect(instance.hasUnsavedChanges()).toBe(true);
    });

    it("treats an uncaptured baseline as unsaved even when timestamps match and export later succeeds", () => {
        let shouldThrow = true;
        let currentExport = '[{"name":"edited"}]';
        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => {
                if (shouldThrow) {
                    throw new Error("temporary export failure");
                }
                return currentExport;
            },
            planet: {
                getTimeLastSaved: () => 100
            }
        });

        shouldThrow = false;
        expect(instance.hasUnsavedChanges()).toBe(true);

        shouldThrow = true;
        instance.markSaved();
        shouldThrow = false;
        expect(instance.hasUnsavedChanges()).toBe(true);

        instance.markSaved();
        expect(instance.hasUnsavedChanges()).toBe(false);
    });

    it("triggers beforeunload warning for recovered sessions even when Planet interface is missing", () => {
        let savedHandler;

        global.jQuery = jest.fn(() => ({
            on: jest.fn((event, handler) => {
                if (event === "beforeunload") {
                    savedHandler = handler;
                }
            }),
            trigger: jest.fn()
        }));

        const instance = new SaveInterface({
            beginnerMode: false,
            prepareExport: () => '[{"name":"recovered"}]'
        });

        expect(instance.hasUnsavedChanges()).toBe(false);

        instance.markUnsaved();
        expect(instance.hasUnsavedChanges()).toBe(true);

        const preventDefault = jest.fn();
        savedHandler({ preventDefault });
        expect(preventDefault).toHaveBeenCalled();
    });
});

describe("saveLilypond Methods", () => {
    let activity, saveInterface, mockActivity, mockDocById;
    let originalClipboard;
    let originalSecureContext;

    beforeEach(() => {
        jest.useRealTimers();
        global.makeKeyboardAccessible = require("../utils/dom-helpers").makeKeyboardAccessible;
        originalClipboard = navigator.clipboard;
        originalSecureContext = window.isSecureContext;
        // Set up the DOM structure
        document.body.innerHTML = `
            <div id="lilypondModal" style="display: none;">
                <div class="modal-content" tabindex="-1">
                    <span class="close">×</span>
                    <div id="fileNameText">File name</div>
                    <input type="text" id="fileName" value="TestProject.ly" tabindex="-1">
                    <p></p>
                    <div id="titleText">Project title</div>
                    <input type="text" id="title" tabindex="-1">
                    <p></p>
                    <div id="authorText">Project author</div>
                    <input type="text" id="author" tabindex="-1">
                    <p></p>
                    <div id="MIDIText">Include MIDI output?</div>
                    <input type="checkbox" id="MIDICheck" tabindex="-1">
                    <p></p>
                    <div id="guitarText">Include guitar tablature output?</div>
                    <input type="checkbox" id="guitarCheck" tabindex="-1">
                    <p></p>
                    <p><button id="submitLilypond">Save as Lilypond</button></p>
                </div>
            </div>
        `;

        // Mock document functions
        global.docById = jest.fn(id => document.getElementById(id));
        jest.spyOn(document, "getElementById").mockImplementation(id =>
            document.querySelector(`#${id}`)
        );
        document.execCommand = jest.fn();
        global.platform = { FF: false };
        global.jQuery = jest.fn(selector => {
            if (selector === window) {
                return { on: jest.fn() };
            }
            return {
                0: { setSelectionRange: jest.fn() },
                appendTo: jest.fn().mockReturnThis(),
                val: jest.fn().mockReturnThis(),
                select: jest.fn(),
                remove: jest.fn(),
                on: jest.fn()
            };
        });
        global.jQuery.noConflict = jest.fn().mockImplementation(() => global.jQuery);

        // Mock activity objects
        activity = {
            PlanetInterface: {
                getCurrentProjectName: jest.fn(() => "Test Project")
            },
            storage: {
                getItem: jest.fn(() => JSON.stringify("Custom Author")),
                setItem: jest.fn()
            },
            save: {
                saveLYFile: jest.fn(),
                download: jest.fn()
            },
            logo: {
                runningLilypond: false,
                MIDIOutput: "",
                guitarOutputHead: "",
                guitarOutputEnd: "",
                notationOutput: "",
                notationNotes: {},
                recordingBuffer: {
                    hasData: false,
                    notationOutput: "",
                    notationNotes: {}
                },
                notation: {
                    notationStaging: [],
                    notationDrumStaging: []
                },
                runLogoCommands: jest.fn()
            },
            textMsg: jest.fn(),
            errorMsg: jest.fn(),
            download: jest.fn()
        };

        // Mock secondary activity object (for different test scenarios)
        mockActivity = {
            ...activity,
            turtles: {
                turtleList: [{ painter: { doClear: jest.fn() } }],
                getTurtleCount: jest.fn(() => 1),
                getTurtle: function (index) {
                    return this.turtleList[index];
                }
            }
        };

        instance = new SaveInterface();
        instance.activity = activity;
        instance.notationConvert = "ly";
        instance.afterSaveLilypondLY = jest.fn();
        saveInterface = new SaveInterface(mockActivity);

        mockSaveLilypondOutput = jest.fn(() => "Lilypond Data");
        global.saveLilypondOutput = mockSaveLilypondOutput;
        mockDocById = jest.fn();

        window.Converter = {
            ly2pdf: jest.fn()
        };

        lydata = "Lilypond Data";
        filename = "TestProject.pdf";
        dataurl = "data:application/pdf;base64,abc123";

        document.body.style.cursor = "";
    });

    afterEach(() => {
        jest.clearAllMocks();
        if (originalClipboard === undefined) {
            delete navigator.clipboard;
        } else {
            navigator.clipboard = originalClipboard;
        }
        Object.defineProperty(window, "isSecureContext", {
            value: originalSecureContext,
            configurable: true
        });
    });

    it("should give a block-saved Lilypond file the default header and closing sections", () => {
        instance.afterSaveLilypond = jest.fn();
        instance.saveLilypondFromBlock("song.ly");

        const logo = instance.activity.logo;
        expect(logo.notationOutput).toBe(LILYPONDHEADER);
        // The MIDI section closes the \score block.
        expect(logo.MIDIOutput).toContain("% MIDI SECTION");
        expect(logo.MIDIOutput.trimEnd().endsWith("}")).toBe(true);
        expect(logo.guitarOutputHead).toContain("% GUITAR TAB SECTION");
        expect(logo.guitarOutputEnd).toContain(">>");
        expect(instance.afterSaveLilypond).toHaveBeenCalledWith("song.ly");
    });

    it("should open the Lilypond modal and populate fields", () => {
        instance.saveLilypond(activity);

        expect(docById("lilypondModal").style.display).toBe("block");
        expect(docById("fileName").value).toBe("Test Project.ly");
        expect(docById("title").value).toBe("Test Project");
        expect(docById("author").value).toBe("Custom Author");
    });

    it("should use the active Planet project name in Lilypond fields", () => {
        const activity = {
            ...mockActivity,
            PlanetInterface: undefined,
            planet: {
                getCurrentProjectName: jest.fn(() => "Planet Score")
            }
        };

        instance.saveLilypond(activity);

        expect(docById("fileName").value).toBe("Planet Score.ly");
        expect(docById("title").value).toBe("Planet Score");
    });

    it("should close the modal when close button is clicked", () => {
        instance.saveLilypond(activity);

        const closeButton = docByClass("close")[0];
        closeButton.click();

        expect(activity.logo.runningLilypond).toBe(false);
        expect(docById("lilypondModal").style.display).toBe("none");
    });

    it("closes with its own close control even when a widget window close button comes first", () => {
        document.body.insertAdjacentHTML(
            "afterbegin",
            '<div id="floatingWindows"><div class="wftButton close"></div></div>'
        );
        const widgetClose = document.querySelector(".wftButton.close");
        const widgetOnClick = jest.fn();
        widgetClose.onclick = widgetOnClick;

        instance.saveLilypond(activity);

        expect(widgetClose.onclick).toBe(widgetOnClick);
        document.querySelector("#lilypondModal .close").click();
        expect(docById("lilypondModal").style.display).toBe("none");
        expect(widgetOnClick).not.toHaveBeenCalled();
    });

    it("closes from the keyboard with Enter or Space on the close control, or Escape", () => {
        const pressKey = (element, key) =>
            element.dispatchEvent(
                new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
            );
        const modal = docById("lilypondModal");
        const closeControl = modal.querySelector(".close");

        for (const [target, key] of [
            [closeControl, "Enter"],
            [closeControl, " "],
            [docById("fileName"), "Escape"]
        ]) {
            instance.saveLilypond(activity);
            expect(modal.style.display).toBe("block");

            pressKey(target, key);

            expect(modal.style.display).toBe("none");
            expect(activity.logo.runningLilypond).toBe(false);
        }
    });

    it("does not pass Enter or Space from the close control on to the app's key handler", () => {
        const documentKeydown = jest.fn();
        document.addEventListener("keydown", documentKeydown);
        try {
            instance.saveLilypond(activity);
            const closeControl = docById("lilypondModal").querySelector(".close");

            for (const key of ["Enter", " "]) {
                instance.saveLilypond(activity);
                closeControl.dispatchEvent(
                    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
                );
            }

            expect(documentKeydown).not.toHaveBeenCalled();
        } finally {
            document.removeEventListener("keydown", documentKeydown);
        }
    });

    it("ignores Escape once the dialog is already closed", () => {
        instance.saveLilypond(activity);
        const modal = docById("lilypondModal");
        modal.style.display = "none";
        activity.logo.runningLilypond = true;

        docById("fileName").dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
        );

        expect(activity.logo.runningLilypond).toBe(true);
    });

    it("moves focus into the dialog and makes the close control a named button", () => {
        instance.saveLilypond(activity);

        expect(document.activeElement).toBe(docById("fileName"));
        const closeControl = docById("lilypondModal").querySelector(".close");
        expect(closeControl.getAttribute("role")).toBe("button");
        expect(closeControl.getAttribute("tabindex")).toBe("0");
        expect(closeControl.getAttribute("aria-label")).toBe("Close");
    });

    it("should call saveLYFile when save button is clicked", () => {
        instance.saveLilypond(activity);

        const saveButton = docById("submitLilypond");
        saveButton.click();

        expect(activity.save.saveLYFile).toHaveBeenCalledWith(false);
    });

    it("should save a Lilypond file with default settings", () => {
        saveInterface.saveLYFile();
        expect(global.docById).toHaveBeenCalledWith("fileName");
    });

    it("should escape quotes and backslashes in the Lilypond title and author", () => {
        document.getElementById("title").value = 'My "Best" Song';
        document.getElementById("author").value = "A\\B";

        saveInterface.saveLYFile();

        expect(mockActivity.logo.notationOutput).toContain('title = "My \\"Best\\" Song"');
        expect(mockActivity.logo.notationOutput).toContain('composer = "A\\\\B"');
    });

    it("should save a Lilypond file with PDF conversion", () => {
        saveInterface.saveLYFile(true);
        expect(saveInterface.notationConvert).toBe("pdf");
    });

    it("should handle MIDI and guitar output settings correctly", () => {
        // Simulate MIDI and guitar checkboxes being checked
        mockDocById.mockImplementation(id => {
            const mockElements = {
                fileName: { value: "testFile" },
                title: { value: "My Project" },
                author: { value: "Mr. Mouse" },
                MIDICheck: { checked: true },
                guitarCheck: { checked: true },
                lilypondModal: { style: { display: "block" } }
            };
            return mockElements[id];
        });

        saveInterface.saveLYFile();
        // Define the expected MIDI output as a string
        const expectedMIDIOutput = `% MIDI SECTION
% Delete the %{ and %} below to include MIDI output.
%{
\\midi {
   \\tempo 4=90
}
%}

}`;
        expect(mockActivity.logo.MIDIOutput).toContain(expectedMIDIOutput);
    });

    it("should call saveLilypondOutput and afterSaveLilypondLY and clear notation output/buffer", () => {
        instance.activity.logo.notationOutput = "previous_lilypond_output";
        instance.activity.logo.recordingBuffer.hasData = true;
        // Called with no file name, as when an export finishes, it uses the dialog's.
        instance.afterSaveLilypond();
        expect(mockSaveLilypondOutput).toHaveBeenCalledWith(instance.activity);
        expect(instance.afterSaveLilypondLY).toHaveBeenCalledWith(
            "Lilypond Data",
            "TestProject.ly"
        );
        expect(instance.notationConvert).toBe("");
        expect(instance.activity.logo.notationOutput).toBe("");
        expect(instance.activity.logo.recordingBuffer.hasData).toBe(false);
    });

    it("preserves buffered recording and notationOutput when saveLilypondOutput throws, allowing retry", () => {
        const preservedOutput = "% preserved lilypond header\n";
        const bufferedStaging = {
            0: [[["C4"], 4, 0, null, 0, -1, false, null]]
        };
        instance.activity.logo.notationOutput = preservedOutput;
        instance.activity.logo.recordingBuffer = {
            hasData: true,
            notationOutput: preservedOutput,
            notationNotes: { 0: "c4" },
            notationStaging: bufferedStaging,
            notationDrumStaging: {}
        };
        instance.activity.turtles = {
            getTurtleCount: jest.fn(() => 1)
        };
        instance.activity.logo.notation = {
            notationStaging: bufferedStaging,
            notationDrumStaging: {}
        };
        instance.notationConvert = "pdf";
        instance.afterSaveLilypondPDF = jest.fn();

        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        try {
            mockSaveLilypondOutput.mockImplementationOnce(() => {
                throw new Error("Invalid tuplet duration in LilyPond export.");
            });

            instance.afterSaveLilypond("song.ly");

            expect(instance.afterSaveLilypondPDF).not.toHaveBeenCalled();
            expect(instance.afterSaveLilypondLY).not.toHaveBeenCalled();
            expect(instance.activity.errorMsg).toHaveBeenCalledWith(
                "Error generating Lilypond output. Invalid tuplet duration in LilyPond export."
            );
            expect(instance.notationConvert).toBe("");
            expect(instance.activity.logo.notationOutput).toBe(preservedOutput);
            expect(instance.activity.logo.recordingBuffer.hasData).toBe(true);
            expect(instance.activity.logo.recordingBuffer.notationStaging).toBe(bufferedStaging);
            expect(document.body.style.cursor).toBe("default");
            expect(instance.activity.logo.runLogoCommands).not.toHaveBeenCalled();

            // Retry with the same recording without rerunning the project.
            instance.afterSaveLilypond("song.ly");

            expect(instance.activity.logo.runLogoCommands).not.toHaveBeenCalled();
            expect(instance.afterSaveLilypondLY).toHaveBeenCalledWith("Lilypond Data", "song.ly");
            expect(instance.activity.logo.notationOutput).toBe("");
            expect(instance.activity.logo.recordingBuffer.hasData).toBe(false);
        } finally {
            consoleErrorSpy.mockRestore();
        }
    });

    it("preserves buffered recording for consecutive failed LilyPond exports and lets saveAbc reuse it", done => {
        const preservedOutput = "% original interactive recording\n";
        const bufferedStaging = {
            0: [[["C4"], 4, 0, null, 0, -1, false, null]]
        };
        instance.activity.logo.notationOutput = preservedOutput;
        instance.activity.logo.notationNotes = {};
        instance.activity.logo.notation = {
            notationStaging: {},
            notationDrumStaging: {}
        };
        instance.activity.logo.recordingBuffer = {
            hasData: true,
            notationOutput: preservedOutput,
            notationNotes: { 0: "c4" },
            notationStaging: bufferedStaging,
            notationDrumStaging: {}
        };
        instance.activity.turtles = {
            getTurtleCount: jest.fn(() => 1)
        };
        instance.activity.save.afterSaveAbc = jest.fn();
        mockSaveLilypondOutput.mockImplementation(() => {
            throw new Error("Invalid tuplet duration in LilyPond export.");
        });

        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        try {
            instance.afterSaveLilypond("first.ly");
            instance.afterSaveLilypond("second.ly");

            expect(instance.activity.logo.recordingBuffer.hasData).toBe(true);
            expect(instance.activity.logo.notationOutput).toBe(preservedOutput);
            expect(instance.activity.logo.runLogoCommands).not.toHaveBeenCalled();
            expect(instance.activity.errorMsg).toHaveBeenCalledTimes(2);

            instance.saveAbc(instance.activity);

            expect(instance.activity.logo.runLogoCommands).not.toHaveBeenCalled();
            expect(instance.activity.logo.notationOutput).toBe(preservedOutput);
            expect(instance.activity.logo.notation.notationStaging[0]).toBe(bufferedStaging[0]);

            setTimeout(() => {
                expect(instance.activity.save.afterSaveAbc).toHaveBeenCalledTimes(1);
                done();
            }, 150);
        } finally {
            consoleErrorSpy.mockRestore();
        }
    });

    it("preserves buffered recording when afterSaveLilypondLY throws synchronously", () => {
        const preservedOutput = "% preserved before handler error\n";
        instance.activity.logo.notationOutput = preservedOutput;
        instance.activity.logo.recordingBuffer.hasData = true;
        mockSaveLilypondOutput.mockImplementationOnce(act => {
            act.logo.notationOutput += "% appended lilypond score\n";
            return act.logo.notationOutput;
        });
        instance.afterSaveLilypondLY = jest.fn(() => {
            throw new Error("Download failed");
        });

        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        try {
            instance.afterSaveLilypond("song.ly");

            expect(instance.activity.errorMsg).toHaveBeenCalledWith(
                "Error generating Lilypond output. Download failed"
            );
            expect(instance.activity.logo.notationOutput).toBe(preservedOutput);
            expect(instance.activity.logo.recordingBuffer.hasData).toBe(true);
            expect(instance.notationConvert).toBe("");
            expect(document.body.style.cursor).toBe("default");
        } finally {
            consoleErrorSpy.mockRestore();
        }
    });

    it("preserves buffered recording when afterSaveLilypondPDF throws synchronously", () => {
        const preservedOutput = "% preserved before pdf handler error\n";
        instance.activity.logo.notationOutput = preservedOutput;
        instance.activity.logo.recordingBuffer.hasData = true;
        instance.notationConvert = "pdf";
        mockSaveLilypondOutput.mockImplementationOnce(act => {
            act.logo.notationOutput += "% appended pdf score\n";
            return act.logo.notationOutput;
        });
        instance.afterSaveLilypondPDF = jest.fn(() => {
            throw new Error("PDF converter unavailable");
        });

        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        try {
            instance.afterSaveLilypond("song.ly");

            expect(instance.activity.errorMsg).toHaveBeenCalledWith(
                "Error generating Lilypond output. PDF converter unavailable"
            );
            expect(instance.activity.logo.notationOutput).toBe(preservedOutput);
            expect(instance.activity.logo.recordingBuffer.hasData).toBe(true);
            expect(instance.notationConvert).toBe("");
            expect(document.body.style.cursor).toBe("default");
        } finally {
            consoleErrorSpy.mockRestore();
        }
    });

    it("clears buffered recording when PDF export handler succeeds", () => {
        instance.activity.logo.notationOutput = "% pending pdf export\n";
        instance.activity.logo.recordingBuffer.hasData = true;
        instance.notationConvert = "pdf";
        instance.afterSaveLilypondPDF = jest.fn();

        instance.afterSaveLilypond("song.ly");

        expect(instance.afterSaveLilypondPDF).toHaveBeenCalledWith("Lilypond Data", "song.ly");
        expect(instance.afterSaveLilypondLY).not.toHaveBeenCalled();
        expect(instance.activity.logo.notationOutput).toBe("");
        expect(instance.activity.logo.recordingBuffer.hasData).toBe(false);
        expect(instance.notationConvert).toBe("");
        expect(document.body.style.cursor).toBe("default");
    });

    it("should save Lilypond under the file name it is given", () => {
        instance.afterSaveLilypond("mysong.ly");
        expect(instance.afterSaveLilypondLY).toHaveBeenCalledWith("Lilypond Data", "mysong.ly");
    });

    it('should set cursor to "wait" and call ly2pdf with correct arguments', () => {
        instance.afterSaveLilypondPDF(lydata, filename);
        expect(document.body.style.cursor).toBe("wait");
        expect(window.Converter.ly2pdf).toHaveBeenCalledWith(lydata, expect.any(Function));
    });

    it('should reset cursor to "default" and call activity.save.download on success', () => {
        // Mock ly2pdf to call the callback with success
        window.Converter.ly2pdf.mockImplementation((lydata, callback) => {
            callback(true, dataurl);
        });

        instance.afterSaveLilypondPDF(lydata, filename);
        expect(document.body.style.cursor).toBe("default");
        expect(activity.save.download).toHaveBeenCalledWith("pdf", dataurl, filename);
    });

    it('should reset cursor to "default" and call errorMsg on failure', () => {
        const errorMessage = "Conversion failed";

        window.Converter.ly2pdf.mockImplementation((lydata, callback) => {
            callback(false, errorMessage);
        });

        // Mock console.debug to verify the error message without mutating global console
        const consoleSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

        try {
            instance.afterSaveLilypondPDF(lydata, filename);

            expect(document.body.style.cursor).toBe("default");
            expect(consoleSpy).toHaveBeenCalledWith("Error: " + errorMessage);
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Failed to convert Lilypond to PDF. Please try saving as .ly file instead.",
                5000
            );
            // Verify activity.save.download is not called
            expect(activity.save.download).not.toHaveBeenCalled();
        } finally {
            consoleSpy.mockRestore();
        }
    });

    it("should show copied message when Clipboard API succeeds", async () => {
        const writeText = jest.fn().mockResolvedValue();
        navigator.clipboard = { writeText };
        Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });

        saveInterface.afterSaveLilypondLY(lydata, filename);
        await writeText.mock.results[0].value;

        expect(writeText).toHaveBeenCalledWith(lydata);
        expect(document.execCommand).not.toHaveBeenCalled();
        expect(mockActivity.textMsg).toHaveBeenCalled();
    });

    it("should fall back to legacy copy when Clipboard API fails", async () => {
        const writeText = jest.fn().mockRejectedValue(new Error("denied"));
        navigator.clipboard = { writeText };
        Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
        document.execCommand.mockReturnValue(true);

        saveInterface.afterSaveLilypondLY(lydata, filename);
        await writeText.mock.results[0].value.catch(() => {});

        expect(writeText).toHaveBeenCalledWith(lydata);
        expect(document.execCommand).toHaveBeenCalledWith("copy");
        expect(mockActivity.textMsg).toHaveBeenCalled();
    });

    it("should not show copied message when all copy methods fail", async () => {
        const writeText = jest.fn().mockRejectedValue(new Error("denied"));
        navigator.clipboard = { writeText };
        Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
        document.execCommand.mockReturnValue(false);

        saveInterface.afterSaveLilypondLY(lydata, filename);
        await writeText.mock.results[0].value.catch(() => {});

        expect(writeText).toHaveBeenCalledWith(lydata);
        expect(document.execCommand).toHaveBeenCalledWith("copy");
        expect(mockActivity.textMsg).not.toHaveBeenCalled();
    });

    it("should download the .ly file under the given file name, or the dialog's", () => {
        delete navigator.clipboard;
        document.execCommand.mockReturnValue(true);
        saveInterface.download = jest.fn();

        saveInterface.afterSaveLilypondLY(lydata, "mysong.ly");
        expect(saveInterface.download).toHaveBeenLastCalledWith(
            "ly",
            expect.any(String),
            "mysong.ly"
        );

        saveInterface.afterSaveLilypondLY(lydata);
        expect(saveInterface.download).toHaveBeenLastCalledWith(
            "ly",
            expect.any(String),
            "TestProject.ly"
        );
    });

    it("should use legacy copy when Clipboard API is unavailable", () => {
        delete navigator.clipboard;
        Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
        document.execCommand.mockReturnValue(true);

        saveInterface.afterSaveLilypondLY(lydata, filename);

        expect(document.execCommand).toHaveBeenCalledWith("copy");
        expect(mockActivity.textMsg).toHaveBeenCalled();
    });
});

describe("MXML Methods", () => {
    let instance, activity, mockLogo, mockTurtles;

    beforeEach(() => {
        const mockPainter1 = { doClear: jest.fn() };
        const mockPainter2 = { doClear: jest.fn() };

        mockTurtles = {
            turtleList: [{ painter: mockPainter1 }, { painter: mockPainter2 }],
            getTurtleCount: function () {
                return this.turtleList.length;
            },
            getTurtle: function (index) {
                return this.turtleList[index];
            }
        };

        mockLogo = {
            runningMxml: false,
            notation: {
                notationStaging: {},
                notationDrumStaging: {}
            },
            runLogoCommands: jest.fn()
        };

        activity = {
            logo: mockLogo,
            turtles: mockTurtles,
            errorMsg: jest.fn()
        };

        instance = new SaveInterface(activity);
        instance.download = jest.fn();

        global.saveMxmlOutput = jest.fn().mockReturnValue("<score>Mock MXML Data</score>");
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it("should initialize MXML state and clear turtle canvases", () => {
        instance.saveMxml("test.mxml");

        // Verify runningMxml flag
        expect(activity.logo.runningMxml).toBe(true);

        // Verify notation staging initialization
        expect(activity.logo.notation.notationStaging[0]).toEqual([]);
        expect(activity.logo.notation.notationStaging[1]).toEqual([]);
        expect(activity.logo.notation.notationDrumStaging[0]).toEqual([]);
        expect(activity.logo.notation.notationDrumStaging[1]).toEqual([]);
        expect(mockTurtles.turtleList[0].painter.doClear).toHaveBeenCalledWith(true, true, true);
        expect(mockTurtles.turtleList[1].painter.doClear).toHaveBeenCalledWith(true, true, true);

        // Verify logo commands run
        expect(activity.logo.runLogoCommands).toHaveBeenCalled();
    });

    it("should generate XML and trigger download", () => {
        const filename = "TestScore.xml";
        instance.afterSaveMxml(filename);

        expect(global.saveMxmlOutput).toHaveBeenCalledWith(activity.logo);

        const expectedData =
            "data:text;utf8," + encodeURIComponent("<score>Mock MXML Data</score>");
        expect(instance.download).toHaveBeenCalledWith("xml", expectedData, filename);

        expect(activity.logo.runningMxml).toBe(false);
    });

    it("should handle empty data gracefully", () => {
        global.saveMxmlOutput.mockReturnValue("");
        instance.afterSaveMxml("empty.xml");
        expect(instance.download).toHaveBeenCalledWith(
            "xml",
            "data:text;utf8," + encodeURIComponent(""),
            "empty.xml"
        );
    });

    it("should reset runningMxml and cursor if saveMxmlOutput throws", () => {
        activity.logo.runningMxml = true;
        document.body.style.cursor = "wait";
        const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        global.saveMxmlOutput.mockImplementation(() => {
            throw new Error("MXML failure");
        });

        instance.afterSaveMxml("broken.xml");

        expect(activity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("MXML failure"));
        expect(activity.logo.runningMxml).toBe(false);
        expect(document.body.style.cursor).toBe("default");
        consoleSpy.mockRestore();
    });
});

describe("Notation-state preparation across exporters", () => {
    let mockActivity, turtlesList, saveInterface;

    beforeEach(() => {
        turtlesList = [
            { painter: { doClear: jest.fn() } },
            { painter: { doClear: jest.fn() } },
            { painter: { doClear: jest.fn() } }
        ];

        mockActivity = {
            turtles: {
                turtleList: turtlesList,
                getTurtleCount: jest.fn(() => turtlesList.length),
                getTurtle: jest.fn(idx => turtlesList[idx])
            },
            logo: {
                runningAbc: false,
                runningLilypond: false,
                runningMxml: false,
                notationOutput: "",
                notationNotes: {},
                notation: {
                    notationStaging: {},
                    notationDrumStaging: {}
                },
                recordingBuffer: {
                    hasData: true,
                    notationOutput: "X:1\nT:Buffered",
                    notationNotes: { 0: "c4", 1: "e4" },
                    notationStaging: {
                        0: ["c4", "d4"],
                        2: ["g4", "a4"]
                    },
                    notationDrumStaging: {
                        0: ["snare"],
                        2: ["bass"]
                    }
                },
                runLogoCommands: jest.fn()
            },
            save: {
                afterSaveAbc: jest.fn()
            },
            errorMsg: jest.fn()
        };

        saveInterface = new SaveInterface(mockActivity);
    });

    describe("restoreRecordedNotation", () => {
        it("should restore notation state across multiple turtles", () => {
            mockActivity.logo.recordingBuffer.notationStaging[1] = ["e4", "f4"];
            mockActivity.logo.recordingBuffer.notationDrumStaging[1] = ["hihat"];

            restoreRecordedNotation(mockActivity);

            expect(mockActivity.logo.notationOutput).toBe("X:1\nT:Buffered");
            expect(mockActivity.logo.notationNotes).toEqual({ 0: "c4", 1: "e4" });
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual(["c4", "d4"]);
            expect(mockActivity.logo.notation.notationStaging[1]).toEqual(["e4", "f4"]);
            expect(mockActivity.logo.notation.notationStaging[2]).toEqual(["g4", "a4"]);
            expect(mockActivity.logo.notation.notationDrumStaging[0]).toEqual(["snare"]);
            expect(mockActivity.logo.notation.notationDrumStaging[1]).toEqual(["hihat"]);
            expect(mockActivity.logo.notation.notationDrumStaging[2]).toEqual(["bass"]);
        });

        it("should handle missing buffered entries and preserve existing staging for those turtles", () => {
            // Turtle 1 is missing in recordingBuffer, but has existing staging in logo.notation
            mockActivity.logo.notation.notationStaging[1] = ["existing_note"];
            mockActivity.logo.notation.notationDrumStaging[1] = ["existing_drum"];

            restoreRecordedNotation(mockActivity);

            // Turtles 0 and 2 are restored from buffer
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual(["c4", "d4"]);
            expect(mockActivity.logo.notation.notationStaging[2]).toEqual(["g4", "a4"]);
            expect(mockActivity.logo.notation.notationDrumStaging[0]).toEqual(["snare"]);
            expect(mockActivity.logo.notation.notationDrumStaging[2]).toEqual(["bass"]);

            // Turtle 1 is untouched
            expect(mockActivity.logo.notation.notationStaging[1]).toEqual(["existing_note"]);
            expect(mockActivity.logo.notation.notationDrumStaging[1]).toEqual(["existing_drum"]);
        });

        it("should preserve existing buffered data in recordingBuffer without mutating it", () => {
            const originalBufferStaging0 = mockActivity.logo.recordingBuffer.notationStaging[0];
            const originalBufferDrumStaging0 =
                mockActivity.logo.recordingBuffer.notationDrumStaging[0];
            const originalNotes = mockActivity.logo.recordingBuffer.notationNotes;
            const originalOutput = mockActivity.logo.recordingBuffer.notationOutput;

            restoreRecordedNotation(mockActivity);

            expect(mockActivity.logo.recordingBuffer.hasData).toBe(true);
            expect(mockActivity.logo.recordingBuffer.notationOutput).toBe(originalOutput);
            expect(mockActivity.logo.recordingBuffer.notationNotes).toBe(originalNotes);
            expect(mockActivity.logo.recordingBuffer.notationStaging[0]).toBe(
                originalBufferStaging0
            );
            expect(mockActivity.logo.recordingBuffer.notationDrumStaging[0]).toBe(
                originalBufferDrumStaging0
            );
        });

        it("should handle null or incomplete activity gracefully", () => {
            expect(() => restoreRecordedNotation(null)).not.toThrow();
            expect(() => restoreRecordedNotation({})).not.toThrow();
            expect(() => restoreRecordedNotation({ logo: {} })).not.toThrow();
        });

        it("should be callable via SaveInterface instance method", () => {
            saveInterface.restoreRecordedNotation(mockActivity);
            expect(mockActivity.logo.notationOutput).toBe("X:1\nT:Buffered");
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual(["c4", "d4"]);
        });
    });

    describe("prepareFreshNotation", () => {
        it("should create separate arrays for each turtle and clear canvases across multiple turtles", () => {
            prepareFreshNotation(mockActivity);

            expect(mockActivity.logo.notationNotes).toEqual({});

            // Verify separate arrays for each turtle (distinct references)
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual([]);
            expect(mockActivity.logo.notation.notationStaging[1]).toEqual([]);
            expect(mockActivity.logo.notation.notationStaging[2]).toEqual([]);
            expect(mockActivity.logo.notation.notationStaging[0]).not.toBe(
                mockActivity.logo.notation.notationStaging[1]
            );
            expect(mockActivity.logo.notation.notationStaging[1]).not.toBe(
                mockActivity.logo.notation.notationStaging[2]
            );

            expect(mockActivity.logo.notation.notationDrumStaging[0]).toEqual([]);
            expect(mockActivity.logo.notation.notationDrumStaging[1]).toEqual([]);
            expect(mockActivity.logo.notation.notationDrumStaging[2]).toEqual([]);
            expect(mockActivity.logo.notation.notationDrumStaging[0]).not.toBe(
                mockActivity.logo.notation.notationDrumStaging[1]
            );
            expect(mockActivity.logo.notation.notationDrumStaging[1]).not.toBe(
                mockActivity.logo.notation.notationDrumStaging[2]
            );

            // Mutating one turtle's staging does not affect others
            mockActivity.logo.notation.notationStaging[0].push("c4");
            expect(mockActivity.logo.notation.notationStaging[1]).toHaveLength(0);

            // Check painters cleared
            turtlesList.forEach(t => {
                expect(t.painter.doClear).toHaveBeenCalledWith(true, true, true);
            });
        });

        it("should handle missing turtles gracefully", () => {
            expect(() => prepareFreshNotation(null)).not.toThrow();
            expect(() => prepareFreshNotation({ logo: {} })).not.toThrow();
        });

        it("should be callable via SaveInterface instance method", () => {
            saveInterface.prepareFreshNotation(mockActivity);
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual([]);
            expect(turtlesList[0].painter.doClear).toHaveBeenCalled();
        });
    });

    describe("Exporter integration with notation-state preparation", () => {
        it("saveAbc should restore notation when buffered data is present", done => {
            saveInterface.saveAbc(mockActivity);

            expect(mockActivity.logo.notationOutput).toBe("X:1\nT:Buffered");
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual(["c4", "d4"]);

            setTimeout(() => {
                expect(mockActivity.save.afterSaveAbc).toHaveBeenCalled();
                done();
            }, 150);
        });

        it("saveAbc should prepare fresh notation when no buffered data is present", () => {
            mockActivity.logo.recordingBuffer.hasData = false;

            saveInterface.saveAbc(mockActivity);

            expect(mockActivity.logo.runningAbc).toBe(true);
            expect(mockActivity.logo.notationOutput).toBe(ABCHEADER);
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual([]);
            expect(mockActivity.logo.notation.notationStaging[1]).toEqual([]);
            expect(turtlesList[0].painter.doClear).toHaveBeenCalledWith(true, true, true);
            expect(mockActivity.logo.runLogoCommands).toHaveBeenCalled();
        });

        it("saveLilypond should restore notation when buffered data is present", () => {
            document.body.innerHTML = `
                <div id="lilypondModal" style="display: none;">
                    <div class="close"></div>
                    <div id="fileNameText"></div>
                    <input id="fileName" value="">
                    <div id="titleText"></div>
                    <input id="title" value="">
                    <div id="authorText"></div>
                    <input id="author" value="">
                    <div id="MIDIText"></div>
                    <div id="guitarText"></div>
                    <button id="submitLilypond"></button>
                </div>
            `;
            mockActivity.storage = { getItem: jest.fn(() => null) };

            saveInterface.saveLilypond(mockActivity);

            expect(mockActivity.logo.notationOutput).toBe("X:1\nT:Buffered");
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual(["c4", "d4"]);
            expect(mockActivity.logo.notation.notationStaging[2]).toEqual(["g4", "a4"]);
        });

        it("saveMxml should always generate fresh notation even when buffered data is present", () => {
            mockActivity.logo.recordingBuffer.hasData = true;
            mockActivity.logo.notation.notationStaging[0] = ["stale_data"];

            saveInterface.saveMxml("test.mxml");

            // runningMxml must be set to true
            expect(mockActivity.logo.runningMxml).toBe(true);

            // Fresh notation state must be prepared (empty arrays, not restored from recordingBuffer)
            expect(mockActivity.logo.notation.notationStaging[0]).toEqual([]);
            expect(mockActivity.logo.notation.notationStaging[1]).toEqual([]);
            expect(mockActivity.logo.notation.notationStaging[2]).toEqual([]);
            expect(mockActivity.logo.notation.notationStaging[0]).not.toBe(
                mockActivity.logo.recordingBuffer.notationStaging[0]
            );

            // Turtle canvases cleared
            turtlesList.forEach(t => {
                expect(t.painter.doClear).toHaveBeenCalledWith(true, true, true);
            });

            // Logo commands executed
            expect(mockActivity.logo.runLogoCommands).toHaveBeenCalled();
        });
    });
});

describe("index.html Lilypond dialog markup", () => {
    it("lets keyboard and screen reader users reach and name every control", () => {
        const html = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");
        const page = new DOMParser().parseFromString(html, "text/html");
        const modal = page.getElementById("lilypondModal");
        const inputs = modal.querySelectorAll("input");

        expect(inputs).toHaveLength(5);
        inputs.forEach(input => {
            expect(input.getAttribute("tabindex")).not.toBe("-1");
            const label = page.getElementById(input.getAttribute("aria-labelledby"));
            expect(modal.contains(label)).toBe(true);
        });
    });
});
