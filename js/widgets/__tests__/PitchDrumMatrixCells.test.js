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

global.PitchDrumMatrixWindow = require("../PitchDrumMatrixWindow.js");
global.PitchDrumMatrixGrid = require("../PitchDrumMatrixGrid.js");
global.PitchDrumMatrixBlocks = require("../PitchDrumMatrixBlocks.js");
global.PitchDrumMatrixCells = require("../PitchDrumMatrixCells.js");
global.PitchDrumMatrixPlayback = require("../PitchDrumMatrixPlayback.js");
global.PitchDrumMatrixSave = require("../PitchDrumMatrixSave.js");
global.PitchDrumMatrix = require("../pitchdrummatrix.js");

const DRUMS = ["kick drum", "snare drum"];
global._ = s => s;
global.platformColor = {
    labelColor: "rgb(144, 193, 0)",
    selectorBackground: "rgb(100, 181, 246)",
    selectorSelected: "rgb(208, 208, 208)"
};
global.docById = id => document.getElementById(id);
global.getDrumName = name => (DRUMS.includes(name) ? name : null);
global.getDrumIcon = () => "icon.svg";
global.getDrumSynthName = name => name;
global.getNote = (note, octave) => [note, octave];
global.normalizeNoteAccidentals = note => note;
global.Singer = { defaultBPMFactor: 1 };
global.MATRIXSOLFEHEIGHT = 30;
global.MATRIXSOLFEWIDTH = 80;
global.DEFAULTVOICE = "electronic synth";

const PitchDrumMatrixCells = global.PitchDrumMatrixCells;
const METHODS = [
    "makeClickable",
    "_setCellPitchDrum",
    "_setPairCell",
    "_cellAccessibleName",
    "_setCellPressed"
];

describe("PitchDrumMatrixCells", () => {
    let pdm;
    let trigger;

    // A grid with a row per pitch block in `rowBlocks` and a column per drum.
    const grid = (rowBlocks, blockMap, matrixBlock) => {
        document.body.innerHTML = "";
        trigger = jest.fn();
        pdm = new PitchDrumMatrix();
        pdm.blockNo = 5;
        pdm.activity = {
            blocks: { blockList: { 5: matrixBlock } },
            logo: { synth: { trigger } },
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) },
            errorMsg: jest.fn()
        };
        pdm.widgetWindow = {
            timerManager: { setTimeout: (callback, delay) => setTimeout(callback, delay) }
        };
        pdm._cellScale = 1;
        pdm.rowLabels = rowBlocks.map(() => "C");
        pdm.rowArgs = rowBlocks.map(() => 4);
        pdm.drums = [...DRUMS];
        rowBlocks.forEach(blk => pdm.addRowBlock(blk));
        pdm.addColBlock(30);
        pdm.addColBlock(31);
        if (blockMap) {
            pdm._blockMaps[5] = blockMap;
        }
        const table = document.createElement("table");
        table.id = "pdmTable";
        document.body.appendChild(table);
        pdm._pdmTable = table;
        pdm._pdmCellTables = [];
        pdm._makeDrumRow(pdm._makeRows());
        pdm.makeClickable();
        return pdm;
    };
    const click = (row, col) => document.getElementById(row + "," + col).click();
    const selected = () =>
        pdm._pdmCellTables.map(table =>
            [...table.rows[0].cells]
                .map(cell => (cell.style.backgroundColor === "black" ? 1 : 0))
                .join("")
        );

    afterEach(() => {
        jest.useRealTimers();
    });

    test("holds exactly the methods moved out of PitchDrumMatrix", () => {
        const names = Object.getOwnPropertyNames(PitchDrumMatrixCells.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on PitchDrumMatrix.prototype", () => {
        expect(PitchDrumMatrix.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(PitchDrumMatrix.prototype[name]).toBe(PitchDrumMatrixCells.prototype[name]);
        }
    });

    test("clicking a cell selects it and maps its pitch block to its drum block", () => {
        grid([20, 21]);

        click(1, 0);

        expect(selected()).toEqual(["00", "10"]);
        expect(pdm._blockMap).toEqual([[21, 30, 0]]);
    });

    test("clicking a selected cell clears it and its mapping", () => {
        grid([20]);
        click(0, 1);

        click(0, 1);

        expect(selected()).toEqual(["00"]);
        expect(pdm._blockMap).toEqual([]);
    });

    test("a row has one drum: picking another replaces it", () => {
        grid([20]);
        click(0, 0);

        click(0, 1);

        expect(selected()).toEqual(["01"]);
        expect(pdm._blockMap).toEqual([[20, 31, 0]]);
    });

    test("clicking plays the pitch, then the drum a moment later", () => {
        jest.useFakeTimers();
        grid([20]);

        click(0, 1);
        expect(trigger).toHaveBeenCalledTimes(1);
        expect(trigger).toHaveBeenLastCalledWith(0, "C4", 0.125, "electronic synth", null, null);

        jest.advanceTimersByTime(250);
        expect(trigger).toHaveBeenCalledTimes(2);
        expect(trigger).toHaveBeenLastCalledWith(0, "C2", 0.125, "snare drum", null, null);
    });

    test("a delayed drum from playback is dropped once that run is over", () => {
        jest.useFakeTimers();
        grid([20]);
        pdm._playing = true;
        pdm._playRun = 1;
        const cell = pdm._pdmCellTables[0].rows[0].cells[0];

        pdm._setPairCell(0, 0, cell, true, 1);
        pdm._playRun = 2;
        jest.advanceTimersByTime(250);

        expect(trigger).toHaveBeenCalledTimes(1);
    });

    test("marks the pairs kept from an earlier run, without playing them", () => {
        grid([20, 21], [[21, 31, 0]]);

        expect(selected()).toEqual(["00", "01"]);
        expect(trigger).not.toHaveBeenCalled();
    });

    test("skips a kept pair whose pitch or drum block is gone", () => {
        grid(
            [20],
            [
                [22, 30, 0],
                [20, 32, 0]
            ]
        );

        expect(selected()).toEqual(["00"]);
    });

    test("puts a kept pair back on its own row of a repeated pitch block", () => {
        grid(
            [20, 20],
            [
                [20, 31, 1],
                [20, 30, 0]
            ]
        );

        expect(selected()).toEqual(["10", "01"]);
    });

    test("puts a kept pair without a row on the first row of its pitch block", () => {
        grid([20, 20], [[20, 30]]);

        expect(selected()).toEqual(["10", "00"]);
    });

    test("marks the cells saved with the project, without playing them", () => {
        grid([20, 21], undefined, { drumCells: [[21, 31, 0]] });

        expect(selected()).toEqual(["00", "01"]);
        expect(pdm._blockMap).toEqual([[21, 31, 0]]);
        expect(trigger).not.toHaveBeenCalled();
    });

    test("clicking a cell keeps it on the block, so it is saved with the project", () => {
        const matrixBlock = { drumCells: [[20, 30, 0]] };
        grid([20, 21], undefined, matrixBlock);

        click(0, 1);
        click(1, 0);

        expect(matrixBlock.drumCells).toEqual([
            [20, 31, 0],
            [21, 30, 0]
        ]);
    });

    describe("keyboard", () => {
        const cellAt = (row, col) => document.getElementById(row + "," + col);
        const press = (key, options) => {
            const event = new KeyboardEvent("keydown", {
                key,
                bubbles: true,
                cancelable: true,
                ...options
            });
            document.activeElement.dispatchEvent(event);
            return event;
        };
        const tabStops = () =>
            [...pdm._pdmTable.querySelectorAll('td[tabindex="0"]')].map(cell => cell.id);

        beforeEach(() => {
            grid([20, 21]);
        });

        test("the grid is one Tab stop that follows the focused cell", () => {
            expect(tabStops()).toEqual(["0,0"]);
            expect(cellAt(1, 1).tabIndex).toBe(-1);

            cellAt(1, 1).focus();

            expect(document.activeElement).toBe(cellAt(1, 1));
            expect(tabStops()).toEqual(["1,1"]);
        });

        test("the arrow keys move focus between cells and stop at the edges", () => {
            cellAt(0, 0).focus();

            const steps = [
                ["ArrowUp", "0,0"],
                ["ArrowLeft", "0,0"],
                ["ArrowRight", "0,1"],
                ["ArrowRight", "0,1"],
                ["ArrowDown", "1,1"],
                ["ArrowDown", "1,1"],
                ["ArrowLeft", "1,0"],
                ["ArrowUp", "0,0"]
            ];
            for (const [key, id] of steps) {
                expect(press(key).defaultPrevented).toBe(true);
                expect(document.activeElement.id).toBe(id);
                expect(tabStops()).toEqual([id]);
            }
            expect(selected()).toEqual(["00", "00"]);
        });

        test.each(["Enter", " "])("%j toggles the mapping of the focused cell", key => {
            cellAt(1, 0).focus();

            expect(press(key).defaultPrevented).toBe(true);
            expect(selected()).toEqual(["00", "10"]);
            expect(pdm._blockMap).toEqual([[21, 30, 0]]);

            press(key, { repeat: true });
            expect(selected()).toEqual(["00", "10"]);

            press(key);
            expect(selected()).toEqual(["00", "00"]);
            expect(pdm._blockMap).toEqual([]);
        });

        test("keeps grid keys from the workspace shortcuts and lets others through", () => {
            const onDocumentKey = jest.fn();
            document.addEventListener("keydown", onDocumentKey);
            cellAt(0, 0).focus();

            press("ArrowDown");
            press(" ");
            expect(onDocumentKey).not.toHaveBeenCalled();

            expect(press("Tab").defaultPrevented).toBe(false);
            expect(onDocumentKey).toHaveBeenCalledTimes(1);
            document.removeEventListener("keydown", onDocumentKey);
        });
    });

    describe("accessibility", () => {
        const cellAt = (row, col) => document.getElementById(row + "," + col);
        const pressed = () =>
            pdm._pdmCellTables.map(table =>
                [...table.rows[0].cells]
                    .map(cell => (cell.getAttribute("aria-pressed") === "true" ? 1 : 0))
                    .join("")
            );

        test("each cell is a named toggle button", () => {
            grid([20, 21]);

            expect(cellAt(0, 0).getAttribute("role")).toBe("button");
            expect(cellAt(0, 0).getAttribute("aria-label")).toBe("C4, kick drum");
            expect(cellAt(0, 0).getAttribute("aria-pressed")).toBe("false");
            expect(cellAt(1, 1).getAttribute("role")).toBe("button");
            expect(cellAt(1, 1).getAttribute("aria-label")).toBe("C4, snare drum");
            expect(pressed()).toEqual(["00", "00"]);
        });

        test("uses the localized pitch and drum names", () => {
            const original = global._;
            global._ = s =>
                ({ C: "do", "kick drum": "grosse caisse", "snare drum": "caisse claire" })[s] || s;
            try {
                grid([20]);
                expect(cellAt(0, 0).getAttribute("aria-label")).toBe("do4, grosse caisse");
                expect(cellAt(0, 1).getAttribute("aria-label")).toBe("do4, caisse claire");
            } finally {
                global._ = original;
            }
        });

        test("toggling a cell updates aria-pressed", () => {
            grid([20]);

            click(0, 1);
            expect(cellAt(0, 1).getAttribute("aria-pressed")).toBe("true");
            expect(pressed()).toEqual(["01"]);

            click(0, 1);
            expect(cellAt(0, 1).getAttribute("aria-pressed")).toBe("false");
            expect(pressed()).toEqual(["00"]);
        });

        test("replacing the drum in a row updates both cells", () => {
            grid([20]);
            click(0, 0);

            click(0, 1);

            expect(cellAt(0, 0).getAttribute("aria-pressed")).toBe("false");
            expect(cellAt(0, 1).getAttribute("aria-pressed")).toBe("true");
            expect(pressed()).toEqual(["01"]);
        });

        test("Clear resets aria-pressed on every cell", () => {
            grid([20, 21]);
            click(0, 0);
            click(1, 1);

            pdm._clear();

            expect(pressed()).toEqual(["00", "00"]);
        });

        test("restored mappings set aria-pressed without playing", () => {
            grid([20, 21], [[21, 31, 0]]);

            expect(pressed()).toEqual(["00", "01"]);
            expect(cellAt(1, 1).getAttribute("aria-pressed")).toBe("true");
            expect(trigger).not.toHaveBeenCalled();
        });

        test("keyboard toggle keeps aria-pressed in sync", () => {
            grid([20, 21]);
            cellAt(1, 0).focus();
            const event = new KeyboardEvent("keydown", {
                key: "Enter",
                bubbles: true,
                cancelable: true
            });
            document.activeElement.dispatchEvent(event);

            expect(pressed()).toEqual(["00", "10"]);
            expect(cellAt(1, 0).getAttribute("aria-pressed")).toBe("true");
        });
    });
});
