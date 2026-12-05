/**
 * MusicBlocks v3.8.0
 *
 * @author shubhamrai9122-creator
 *
 * @copyright 2026 shubhamrai9122-creator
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

/*
 * Translated strings are filled in with .replace(/%s/g, ...), so a
 * translation that drops or mangles a %s or %d placeholder (for example
 * "% s") silently loses the value it should show.
 */

const fs = require("fs");
const path = require("path");

const LOCALES_DIR = path.join(__dirname, "..", "..", "locales");
const PLACEHOLDER = /%(?:\d+\$)?[sd]/g;

const placeholders = text => (text.match(PLACEHOLDER) || []).sort();

describe("locale placeholders", () => {
    const files = fs.readdirSync(LOCALES_DIR).filter(name => name.endsWith(".json"));

    it.each(files)("%s keeps every %%s and %%d placeholder", file => {
        const translations = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), "utf8"));
        const mismatches = Object.entries(translations)
            .filter(([, value]) => typeof value === "string" && value.trim() !== "")
            .filter(([key, value]) => placeholders(key).join() !== placeholders(value).join())
            .map(([key, value]) => `${key} -> ${value}`);

        expect(mismatches).toEqual([]);
    });
});
