/**
 * @license
 * MusicBlocks v3.8.0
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

/**
 * @file ast2blocks-config-ready.test.js
 * @description Tests for js/utils/ast2blocks-config-ready.js
 */

describe("ast2blocks-config-ready", () => {
    beforeEach(() => {
        jest.resetModules();
        delete window.ast2blocklist_config;
        delete window.ast2blocklist_config_ready;
        delete window.ast2blocklist_config_failed;
    });

    test("resolves immediately when the config global is already set", async () => {
        window.ast2blocklist_config = { fromGlobal: true };

        require("../ast2blocks-config-ready");

        expect(window.ast2blocklist_config_failed).toBe(false);
        await expect(window.ast2blocklist_config_ready).resolves.toEqual({ fromGlobal: true });
    });

    test("injects a script tag and resolves on load when the config isn't ready yet", async () => {
        const appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(node => {
            window.ast2blocklist_config = { fromScript: true };
            node.onload();
            return node;
        });

        require("../ast2blocks-config-ready");

        await expect(window.ast2blocklist_config_ready).resolves.toEqual({ fromScript: true });

        const injectedScript = appendChildSpy.mock.calls[0][0];
        expect(injectedScript.src).toContain("js/js-export/ast2blocks.config.js");
        expect(injectedScript.defer).toBe(true);

        appendChildSpy.mockRestore();
    });

    test("marks the config as failed and rejects when the injected script errors", async () => {
        const appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(node => {
            node.onerror();
            return node;
        });

        require("../ast2blocks-config-ready");

        await expect(window.ast2blocklist_config_ready).rejects.toThrow(
            "ast2blocks.config.js failed to load"
        );
        expect(window.ast2blocklist_config_failed).toBe(true);

        appendChildSpy.mockRestore();
    });
});
