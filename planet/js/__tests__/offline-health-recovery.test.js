/**
 * MusicBlocks v3.8.0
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

"use strict";

const NetworkMonitor = require("../NetworkMonitor");
global.NetworkMonitor = NetworkMonitor;
const OfflineCommitManager = require("../OfflineCommitManager");

test("retries a pending draft after HTTP 503 changes to HTTP 200", async () => {
    const originalFetch = global.fetch;
    const originalOnline = Object.getOwnPropertyDescriptor(navigator, "onLine");
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    let finishInitial;
    global.fetch = jest.fn().mockImplementationOnce(
        () =>
            new Promise(resolve => {
                finishInitial = resolve;
            })
    );
    const draft = { id: "draft", status: "pending", data: "song", timestamp: 1 };
    const storage = {
        data: {
            Projects: {
                p: { GitRepoData: { repoName: "song", hashedKey: "key" }, commitDrafts: [draft] }
            }
        },
        dataLoaded: Promise.resolve(),
        get: jest.fn(async () => null),
        reserveDraftReplay: jest.fn(async (id, draftId, repo, key, attempt) => ({
            attempt: { id: attempt.id, until: Date.now() + attempt.timeout },
            started: true
        })),
        addCommitDraft: jest.fn(async (id, value) => {
            storage.data.Projects[id].commitDrafts.push(value);
            return true;
        }),
        updateDraftStatus: jest.fn(async (id, draftId) => {
            storage.data.Projects[id].commitDrafts.find(item => item.id === draftId).status =
                "synced";
        }),
        setCachedCommits: jest.fn(async () => {}),
        removeSyncedDrafts: jest.fn(async () => {})
    };
    const server = {
        editProject: jest.fn((repo, key, data, message, callback) =>
            callback({ success: true, sha: "sha" })
        ),
        getCommitHistory: jest.fn((repo, callback) => callback({ success: true, data: [] }))
    };
    const manager = new OfflineCommitManager(storage, server);
    try {
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(server.editProject).not.toHaveBeenCalled();
        finishInitial({ ok: false, status: 503 });
        await manager._monitor.waitForClassification();
        expect(manager.isOnline).toBe(false);
        expect(server.editProject).not.toHaveBeenCalled();
        global.fetch.mockResolvedValue({ ok: true, status: 200 });
        const sync = jest.spyOn(manager, "_onOnline");
        await manager._monitor.forceProbe();
        await sync.mock.results[0].value;
        expect(server.editProject.mock.calls.map(call => call[2])).toEqual(["song"]);
        expect(draft.status).toBe("synced");
    } finally {
        manager.destroy();
        global.fetch = originalFetch;
        if (originalOnline) Object.defineProperty(navigator, "onLine", originalOnline);
        else delete navigator.onLine;
    }
});
