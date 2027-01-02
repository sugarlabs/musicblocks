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
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const fs = require("node:fs");
const path = require("node:path");

// Match Cypress's default E2E pattern, including specs nested in subdirectories.
function selectSpecs(files, shard, total) {
    if (!Number.isInteger(total) || !Number.isInteger(shard) || shard < 1 || shard > total) {
        throw new Error("Expected a shard number between 1 and the shard count");
    }
    const specs = files.filter(file => /\.cy\.[jt]sx?$/.test(file)).sort();
    if (specs.length < total) {
        throw new Error("Each Cypress shard needs at least one spec");
    }
    // Cypress parses --spec as a comma-separated list of glob patterns.
    for (const spec of specs) {
        if (/[\r\n,*?{}[\]!"\\]/.test(spec)) {
            throw new Error("Unsupported character in Cypress spec path: " + JSON.stringify(spec));
        }
    }
    return specs.filter((_, index) => index % total === shard - 1);
}

if (require.main === module) {
    const root = "cypress/e2e";
    const files = fs
        .readdirSync(root, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => path.join(entry.parentPath, entry.name).split(path.sep).join("/"));
    const specs = selectSpecs(files, Number(process.argv[2]), Number(process.argv[3]));
    console.log("files=" + specs.join(","));
}

module.exports = { selectSpecs };
