/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks contributors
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

global._ = msg => msg;
global.MeterWidgetWindow = require("../MeterWidgetWindow.js");
global.MeterWidgetMeter = require("../MeterWidgetMeter.js");
global.MeterWidgetPlayback = require("../MeterWidgetPlayback.js");
global.MeterWidgetWheel = require("../MeterWidgetWheel.js");
global.MeterWidgetSave = require("../MeterWidgetSave.js");
const MeterWidget = require("../meterwidget.js");

const MeterWidgetSave = global.MeterWidgetSave;

describe("MeterWidgetSave", () => {
    let widget;
    let loadNewBlocks;

    beforeEach(() => {
        loadNewBlocks = jest.fn();
        widget = Object.create(MeterWidget.prototype);
        widget.activity = { blocks: { loadNewBlocks } };
    });

    test("holds exactly the methods moved out of MeterWidget", () => {
        const names = Object.getOwnPropertyNames(MeterWidgetSave.prototype).filter(
            name => name !== "constructor"
        );
        expect(names).toEqual(["_save"]);
    });

    test("installModules puts the same function on MeterWidget.prototype", () => {
        expect(MeterWidget.installModules()).toBe(true);
        expect(MeterWidget.prototype._save).toBe(MeterWidgetSave.prototype._save);
    });

    test("records the load token returned by loadNewBlocks for undo", () => {
        const recordLoadUndo = jest.fn();
        loadNewBlocks.mockReturnValue(42);
        widget.activity.blocks.recordLoadUndo = recordLoadUndo;
        widget._strongBeats = [true, false];

        widget._save();

        expect(recordLoadUndo).toHaveBeenCalledWith(42);
    });

    test("calls the default action by its translated name", () => {
        jest.spyOn(global, "_").mockImplementation(msg => (msg === "action" ? "acción" : msg));
        widget._strongBeats = [true, true, true];

        widget._save();

        const names = loadNewBlocks.mock.calls[0][0]
            .filter(([, block]) => block[0] === "text")
            .map(([, block]) => block[1].value);
        expect(names).toEqual(["acción", "acción", "acción"]);

        widget._strongBeats = [true, false, false];

        widget._save();

        expect(loadNewBlocks.mock.calls[1][0][2][1]).toEqual(["text", { value: "acción" }]);
    });

    test("keeps calling an English action stack when there is no translated one", () => {
        jest.spyOn(global, "_").mockImplementation(msg => (msg === "action" ? "acción" : msg));
        widget.activity.blocks.blockList = [
            { name: "action", connections: [null, 1, null, null] },
            { name: "text", value: "action", connections: [0] }
        ];
        widget._strongBeats = [true, false];

        widget._save();

        expect(loadNewBlocks.mock.calls[0][0][2][1]).toEqual(["text", { value: "action" }]);
    });

    test("makes one on strong beat do block for one strong beat", () => {
        widget._strongBeats = [false, false, true, false];

        widget._save();

        expect(loadNewBlocks).toHaveBeenCalledWith([
            [0, "onbeatdo", 100, 100, [null, 1, 2, null]],
            [1, ["number", { value: 3 }], 0, 0, [0]],
            [2, ["text", { value: "action" }], 0, 0, [0]]
        ]);
    });

    test("chains a block for each strong beat", () => {
        widget._strongBeats = [true, false, true, false, true, false];

        widget._save();

        expect(loadNewBlocks).toHaveBeenCalledWith([
            [0, "onbeatdo", 100, 100, [null, 1, 2, 3]],
            [1, ["number", { value: 1 }], 0, 0, [0]],
            [2, ["text", { value: "action" }], 0, 0, [0]],
            [3, "onbeatdo", 0, 0, [0, 4, 5, 6]],
            [4, ["number", { value: 3 }], 0, 0, [3]],
            [5, ["text", { value: "action" }], 0, 0, [3]],
            [6, "onbeatdo", 0, 0, [3, 7, 8, null]],
            [7, ["number", { value: 5 }], 0, 0, [6]],
            [8, ["text", { value: "action" }], 0, 0, [6]]
        ]);
    });

    test("makes no blocks without strong beats and skips recording undo", () => {
        const recordLoadUndo = jest.fn();
        widget.activity.blocks.recordLoadUndo = recordLoadUndo;
        widget._strongBeats = [false, false, false];

        widget._save();

        expect(loadNewBlocks).toHaveBeenCalledWith([]);
        expect(recordLoadUndo).not.toHaveBeenCalled();
    });
});
