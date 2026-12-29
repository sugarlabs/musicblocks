const LegoBricksExport = require("../LegoBricksExport");

describe("LegoBricksExport._convertRowToPitch", () => {
    let exporter;

    beforeEach(() => {
        exporter = new LegoBricksExport();
    });

    test.each([
        ["do4", { solfege: "do", octave: 4 }],
        ["re4", { solfege: "re", octave: 4 }],
        ["mi4", { solfege: "mi", octave: 4 }],
        ["fa4", { solfege: "fa", octave: 4 }],
        ["sol4", { solfege: "sol", octave: 4 }],
        ["la5", { solfege: "la", octave: 5 }],
        ["ti3", { solfege: "ti", octave: 3 }],
        ["do#4", { solfege: "do♯", octave: 4 }],
        ["do♯4", { solfege: "do♯", octave: 4 }],
        ["solb4", { solfege: "sol♭", octave: 4 }],
        ["sol♭4", { solfege: "sol♭", octave: 4 }],
        ["C4", { solfege: "do", octave: 4 }],
        ["F♯4", { solfege: "fa♯", octave: 4 }],
        ["B♭3", { solfege: "ti♭", octave: 3 }]
    ])("converts %s to %j", (note, expected) => {
        expect(exporter._convertRowToPitch({ note })).toEqual(expected);
    });

    test.each([["xyz4"], [""], [null], [undefined]])(
        "returns null for invalid note %j",
        note => {
            expect(exporter._convertRowToPitch({ note })).toBeNull();
        }
    );
});
