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

// Checks that a pull request includes the review materials maintainers need:
// - UI/UX changes: a screenshot or screen-recording under "Visual Changes".
// - Bug fixes: a changed test file, or an attached example file / project link
//   so reviewers can reproduce the bug without building their own example.
// Reads only the PR body, labels and changed-file list; never runs PR code.

// Maintainers can add this label when a PR genuinely needs no materials.
const SKIP_LABEL = "materials-not-needed";

const MEDIA_PATTERN =
    /!\[[\s\S]*?\]\([^\s)]+\)|https?:\/\/(?:github\.com\/user-attachments\/assets\/|user-images\.githubusercontent\.com\/)[^\s<>"'`()[\]]+|<\s*(?:img|video)\b[^>]*\bsrc\s*=\s*(?:"[^"\s>]+"|'[^'\s>]+'|[^"'\s>]+)[^>]*>|<\s*video\b[\s\S]*?<\s*source\b[^>]*\bsrc\s*=\s*(?:"[^"\s>]+"|'[^'\s>]+'|[^"'\s>]+)|https?:\/\/[^\s<>"'`()[\]]+\.(?:png|jpe?g|gif|webp|svg|mp4|webm|mov)\b/i;

// An uploaded file, a shared Music Blocks project, or a link to a music file.
const EXAMPLE_PATTERN =
    /https?:\/\/github\.com\/user-attachments\/files\/[^\s<>"'`()[\]]+|https?:\/\/musicblocks\.sugarlabs\.org\/[^\s<>"'`()[\]]*[?&](?:id|repo)=[^\s<>"'`()[\]]+|https?:\/\/[^\s<>"'`()[\]]+\.(?:xml|musicxml|mxl|abc|midi?|tb|zip)\b/i;

const TEST_FILE_PATTERNS = [
    /(^|\/)__tests__\//,
    /\.(?:test|spec)\.[cm]?[jt]sx?$/,
    /\.cy\.[jt]s$/,
    /^cypress\//,
    /^test\//,
    /(^|\/)fixtures?\//,
    /(^|\/)test_[^/]+\.py$/,
    /_test\.py$/
];

const UI_FILE_PATTERN = /^css\/|\.(?:css|scss|sass|less)$/i;

/**
 * Removes HTML comments and normalises line endings.
 *
 * @param {string} body - Raw PR description.
 * @returns {string} Cleaned description.
 */
function cleanBody(body) {
    return String(body || "")
        .replace(/\r\n?/g, "\n")
        .replace(/<!--[\s\S]*?-->/g, "");
}

/**
 * Returns the text under a "## <heading>" section, up to the next "## " heading.
 * Sub-headings such as "### Before" stay inside the section.
 *
 * @param {string} body - Cleaned PR description.
 * @param {string} heading - Section heading without the leading "##".
 * @returns {string} Section content, or "" if the section is missing.
 */
function getSection(body, heading) {
    const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = body.match(
        new RegExp(`(?:^|\\n)##\\s*${escaped}[^\\n]*\\n([\\s\\S]*?)(?=\\n##\\s|$)`, "i")
    );
    return match ? match[1] : "";
}

/**
 * Checks whether a category checkbox is ticked in the PR description.
 *
 * @param {string} body - Cleaned PR description.
 * @param {string} name - Category name as written in the template.
 * @returns {boolean} True when "- [x] <name>" is present.
 */
function isCategoryChecked(body, name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`-\\s*\\[x\\]\\s*${escaped}`, "i").test(body);
}

/**
 * @param {string} path - Changed file path.
 * @returns {boolean} True for test, spec, Cypress or fixture files.
 */
function isTestFile(path) {
    return TEST_FILE_PATTERNS.some(pattern => pattern.test(path));
}

/**
 * Decides which review materials are missing from a PR.
 *
 * @param {object} pr - PR data.
 * @param {string} pr.body - PR description.
 * @param {string[]} pr.files - Changed file paths.
 * @param {string[]} pr.labels - Label names on the PR.
 * @returns {{failures: string[], warnings: string[], skipped: boolean}} Result.
 */
function evaluatePrMaterials({ body, files = [], labels = [] }) {
    const result = { failures: [], warnings: [], skipped: false };

    if (labels.includes(SKIP_LABEL)) {
        result.skipped = true;
        return result;
    }

    const cleaned = cleanBody(body);
    const visualChanges = getSection(cleaned, "Visual Changes");
    const hasVisualMedia = MEDIA_PATTERN.test(visualChanges);

    if (isCategoryChecked(cleaned, "UI/UX")) {
        if (!hasVisualMedia) {
            result.failures.push(
                "**UI/UX** is checked, but the **Visual Changes** section has no screenshot or " +
                    "screen-recording. Please add at least one image or video showing the change " +
                    "(before and after if you can)."
            );
        }
    } else if (files.some(path => UI_FILE_PATTERN.test(path)) && !hasVisualMedia) {
        result.warnings.push(
            "This PR changes style files but has no screenshot under **Visual Changes**. " +
                "If it changes how anything looks, please check **UI/UX** and add a screenshot."
        );
    }

    if (isCategoryChecked(cleaned, "Bug Fix")) {
        const changesTests = files.some(isTestFile);
        const hasExample = EXAMPLE_PATTERN.test(cleaned);
        if (!changesTests && !hasExample) {
            result.failures.push(
                "**Bug Fix** is checked, but the PR adds or updates no test file and attaches no " +
                    "example. Please either add a test, or attach a file that reproduces the bug " +
                    "(for example a MusicXML/ABC/MIDI file or a shared Music Blocks project link), " +
                    "so reviewers do not have to build one themselves."
            );
        }
    }

    return result;
}

/**
 * Formats the failure message shown on the check.
 *
 * @param {string[]} failures - Failure reasons.
 * @returns {string} Markdown message.
 */
function buildFailureMessage(failures) {
    return [
        "## Missing PR materials",
        "",
        ...failures.map(reason => `- ${reason}`),
        "",
        "Edit the PR description to fix this; the check runs again automatically.",
        `A maintainer can add the \`${SKIP_LABEL}\` label if this PR really needs none of these.`
    ].join("\n");
}

/**
 * Entry point for actions/github-script.
 *
 * @param {{github: object, context: object, core: object}} deps - github-script globals.
 * @returns {Promise<object>} Evaluation result.
 */
async function handlePrMaterials({ github, context, core }) {
    const pr = context.payload.pull_request;
    const changed = await github.paginate(github.rest.pulls.listFiles, {
        owner: context.repo.owner,
        repo: context.repo.repo,
        pull_number: pr.number,
        per_page: 100
    });

    const result = evaluatePrMaterials({
        body: pr.body,
        files: changed.map(file => file.filename),
        labels: (pr.labels || []).map(label => label.name)
    });

    if (result.skipped) {
        core.info(`"${SKIP_LABEL}" label present; skipping materials check.`);
        return result;
    }
    result.warnings.forEach(warning => core.warning(warning));
    if (result.failures.length > 0) {
        core.setFailed(buildFailureMessage(result.failures));
    } else {
        core.info("Required PR materials found.");
    }
    return result;
}

module.exports = {
    SKIP_LABEL,
    cleanBody,
    getSection,
    isCategoryChecked,
    isTestFile,
    evaluatePrMaterials,
    buildFailureMessage,
    handlePrMaterials
};
