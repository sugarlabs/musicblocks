/**
 * MusicBlocks v3.6.2
 *
 * @author Stuti Jain
 *
 * @copyright 2026 Stuti Jain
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

// PracticeManager reads localStorage and calls _() as it loads, so both exist before the require.
global._ = text => text;

const { PracticeManager } = require("../practiceManager");

const STORAGE_KEY = "mb_practice_levels";
const JOURNAL_STORAGE_KEY = "mb_explorer_journal";

const ISLAND = "echo_island";
const BIG_BADGE = { id: "echo_island_guardian", label: "Echo Island Guardian" };

const makeProblem = (level, overrides = {}) => ({
    level,
    island: ISLAND,
    title: `Lesson ${level}`,
    journal: { title: `Page ${level}`, island: "Echo Island", learned: ["Patterns"] },
    ...overrides
});

const badge = (id, criterion = "completePattern") => ({ id, label: id, criterion });

beforeEach(() => {
    localStorage.clear();
    PracticeManager.progress = {};
    PracticeManager._progressStorageRaw = null;
    PracticeManager._progressSavePending = false;
    PracticeManager._pendingLevelBadges = new Map();
    PracticeManager._pendingBigBadges = new Set();
    PracticeManager.journal = { version: 1, pages: {}, generalNotes: [] };
    PracticeManager._journalStorageRaw = null;
    PracticeManager._journalSaveFailed = false;
});

describe("PracticeManager progress records", () => {
    test("an unseen level is incomplete and holds no badges", () => {
        expect(PracticeManager.getLevelRecord(1)).toEqual({ complete: false, badges: [] });
        expect(PracticeManager.isLevelComplete(1)).toBe(false);
        expect(PracticeManager.getLevelBadges(1)).toEqual([]);
    });

    test("reads the legacy format where a finished level was stored as true", () => {
        PracticeManager.progress[1] = true;

        expect(PracticeManager.getLevelRecord(1)).toEqual({ complete: true, badges: [] });
        expect(PracticeManager.isLevelComplete(1)).toBe(true);
    });

    test("tolerates a record whose badge list is missing or malformed", () => {
        PracticeManager.progress[1] = { complete: true, badges: "not-an-array" };

        expect(PracticeManager.getLevelBadges(1)).toEqual([]);
    });

    test("getBigBadges returns an empty list until an island is finished", () => {
        expect(PracticeManager.getBigBadges()).toEqual([]);

        PracticeManager.progress.bigBadges = ["echo_island_guardian"];

        expect(PracticeManager.getBigBadges()).toEqual(["echo_island_guardian"]);
    });

    test("save writes progress to localStorage", () => {
        PracticeManager.progress[2] = { complete: true, badges: ["a"] };
        PracticeManager.save();

        expect(JSON.parse(localStorage.getItem(STORAGE_KEY))).toEqual({
            2: { complete: true, badges: ["a"] }
        });
    });
});

describe("PracticeManager.awardLevelBadges", () => {
    test("awards badges that have not been earned before", () => {
        const problem = makeProblem(1);

        const awarded = PracticeManager.awardLevelBadges(problem, [badge("x"), badge("y")]);

        expect(awarded.map(b => b.id)).toEqual(["x", "y"]);
        expect(PracticeManager.getLevelBadges(1)).toEqual(["x", "y"]);
    });

    test("does not award the same badge twice", () => {
        const problem = makeProblem(1);
        PracticeManager.awardLevelBadges(problem, [badge("x")]);

        const again = PracticeManager.awardLevelBadges(problem, [badge("x")]);

        expect(again).toEqual([]);
        expect(PracticeManager.getLevelBadges(1)).toEqual(["x"]);
    });

    test("persists the award so it survives a reload", () => {
        PracticeManager.awardLevelBadges(makeProblem(1), [badge("x")]);

        expect(JSON.parse(localStorage.getItem(STORAGE_KEY))[1].badges).toEqual(["x"]);
    });
});

describe("PracticeManager.completeLevel", () => {
    const allProblems = [makeProblem(1), makeProblem(2)];

    test("marks the level complete and reports the badges it awarded", () => {
        const result = PracticeManager.completeLevel(allProblems[0], [badge("x")], allProblems);

        expect(PracticeManager.isLevelComplete(1)).toBe(true);
        expect(result.newBadges.map(b => b.id)).toEqual(["x"]);
    });

    test("withholds the island badge until every lesson on the island is done", () => {
        const problem = makeProblem(1, { bigBadge: BIG_BADGE });

        const result = PracticeManager.completeLevel(problem, [], allProblems);

        expect(result.newBigBadges).toEqual([]);
        expect(PracticeManager.getBigBadges()).toEqual([]);
    });

    test("awards the island badge when the last lesson on the island is finished", () => {
        PracticeManager.completeLevel(makeProblem(1), [], allProblems);
        const problem = makeProblem(2, { bigBadge: BIG_BADGE });

        const result = PracticeManager.completeLevel(problem, [], allProblems);

        expect(result.newBigBadges).toEqual([BIG_BADGE]);
        expect(PracticeManager.getBigBadges()).toEqual([BIG_BADGE.id]);
    });

    test("does not award the same island badge a second time", () => {
        const problem = makeProblem(2, { bigBadge: BIG_BADGE });
        PracticeManager.completeLevel(makeProblem(1), [], allProblems);
        PracticeManager.completeLevel(problem, [], allProblems);

        const again = PracticeManager.awardBigBadges(problem, allProblems);

        expect(again).toEqual([]);
        expect(PracticeManager.getBigBadges()).toEqual([BIG_BADGE.id]);
    });

    test("a lesson with no island badge never awards one", () => {
        const problem = makeProblem(1, { island: undefined });

        expect(PracticeManager.awardBigBadges(problem, allProblems)).toEqual([]);
    });
});

describe("PracticeManager journal pages", () => {
    test("creates a page seeded from the lesson with every artifact bucket present", () => {
        const page = PracticeManager.ensureJournalPage(makeProblem(3));

        expect(page.id).toBe("lesson-3");
        expect(page.level).toBe(3);
        expect(page.title).toBe("Page 3");
        expect(page.island).toBe("Echo Island");
        expect(page.learned).toEqual(["Patterns"]);
        expect(Object.keys(page.artifacts).sort()).toEqual([
            "audio",
            "badges",
            "drawings",
            "images",
            "notes",
            "stickers",
            "videos"
        ]);
    });

    test("falls back to the lesson title when the journal block omits one", () => {
        const page = PracticeManager.ensureJournalPage({ level: 4, title: "Lesson 4" });

        expect(page.title).toBe("Lesson 4");
        expect(page.island).toBe("");
        expect(page.learned).toEqual([]);
    });

    test("refreshes an existing page without discarding the notes already on it", () => {
        const problem = makeProblem(3);
        PracticeManager.ensureJournalPage(problem);
        PracticeManager.saveJournalNote(problem, "my note", "What surprised you?");

        const updated = PracticeManager.ensureJournalPage(
            makeProblem(3, { journal: { title: "New Title", island: "Echo", learned: ["Loops"] } })
        );

        expect(updated.title).toBe("New Title");
        expect(updated.learned).toEqual(["Loops"]);
        expect(updated.artifacts.notes).toHaveLength(1);
    });

    test("lists pages in level order", () => {
        PracticeManager.ensureJournalPage(makeProblem(3));
        PracticeManager.ensureJournalPage(makeProblem(1));
        PracticeManager.ensureJournalPage(makeProblem(2));

        expect(PracticeManager.getJournalPages().map(p => p.level)).toEqual([1, 2, 3]);
    });

    test("getJournalPage returns null for a lesson with no page", () => {
        expect(PracticeManager.getJournalPage(9)).toBeNull();
    });

    test("syncCompletedJournalPages only creates pages for finished lessons", () => {
        const problems = [makeProblem(1), makeProblem(2)];
        PracticeManager.progress[1] = { complete: true, badges: [] };

        const pages = PracticeManager.syncCompletedJournalPages(problems);

        expect(pages.map(p => p.level)).toEqual([1]);
    });
});

describe("PracticeManager journal notes", () => {
    const problem = makeProblem(3);

    test("saves a note and stores the prompt beside it", () => {
        const page = PracticeManager.saveJournalNote(problem, "  spaced  ", "Why?");

        expect(page.artifacts.notes).toHaveLength(1);
        expect(page.artifacts.notes[0].text).toBe("spaced");
        expect(page.artifacts.notes[0].prompt).toBe("Why?");
    });

    test("uses a default prompt when none is supplied", () => {
        const page = PracticeManager.saveJournalNote(problem, "text");

        expect(page.artifacts.notes[0].prompt).toBe("What surprised you today?");
    });

    test("editing an existing note updates it instead of adding another", () => {
        const first = PracticeManager.saveJournalNote(problem, "first", "Why?");
        const noteId = first.artifacts.notes[0].id;

        const page = PracticeManager.saveJournalNote(problem, "second", "Why?", noteId);

        expect(page.artifacts.notes).toHaveLength(1);
        expect(page.artifacts.notes[0].text).toBe("second");
    });

    test("deletes a note and reports whether anything was removed", () => {
        const page = PracticeManager.saveJournalNote(problem, "text", "Why?");
        const noteId = page.artifacts.notes[0].id;

        expect(PracticeManager.deleteJournalNote(problem, noteId)).toBe(true);
        expect(PracticeManager.getJournalPage(3).artifacts.notes).toEqual([]);
        expect(PracticeManager.deleteJournalNote(problem, noteId)).toBe(false);
    });

    test("deleting from a lesson with no page at all is a no-op", () => {
        expect(PracticeManager.deleteJournalNote(makeProblem(8), "missing")).toBe(false);
    });

    test("persists the journal to localStorage", () => {
        PracticeManager.saveJournalNote(problem, "text", "Why?");

        const stored = JSON.parse(localStorage.getItem(JOURNAL_STORAGE_KEY));

        expect(stored.pages["3"].artifacts.notes[0].text).toBe("text");
    });
});

describe("PracticeManager general notes", () => {
    test("creates a note with a title and an opening entry", () => {
        const page = PracticeManager.createGeneralNote("Ideas", "first thought");

        expect(page.title).toBe("Ideas");
        expect(page.artifacts.notes).toHaveLength(1);
        expect(page.artifacts.notes[0].text).toBe("first thought");
    });

    test("an untitled note is given a default name and stays empty", () => {
        const page = PracticeManager.createGeneralNote("   ", "   ");

        expect(page.title).toBe("Untitled Note");
        expect(page.artifacts.notes).toEqual([]);
    });

    test("lists notes with the most recently updated first", () => {
        const older = PracticeManager.createGeneralNote("Older");
        const newer = PracticeManager.createGeneralNote("Newer");
        older.updatedAt = "2020-01-01T00:00:00.000Z";
        newer.updatedAt = "2026-01-01T00:00:00.000Z";

        expect(PracticeManager.getGeneralNotes().map(n => n.title)).toEqual(["Newer", "Older"]);
    });

    test("finds a note by id and returns null for an unknown one", () => {
        const page = PracticeManager.createGeneralNote("Ideas");

        expect(PracticeManager.getGeneralNote(page.id).title).toBe("Ideas");
        expect(PracticeManager.getGeneralNote("nope")).toBeNull();
    });

    test("renames a note, falling back to the default name when blank", () => {
        const page = PracticeManager.createGeneralNote("Ideas");

        expect(PracticeManager.updateGeneralNoteTitle(page.id, "Better").title).toBe("Better");
        expect(PracticeManager.updateGeneralNoteTitle(page.id, "  ").title).toBe("Untitled Note");
        expect(PracticeManager.updateGeneralNoteTitle("nope", "x")).toBeNull();
    });

    test("adds and then edits an entry inside a note", () => {
        const page = PracticeManager.createGeneralNote("Ideas");

        const added = PracticeManager.saveGeneralNoteEntry(page.id, "one");
        const noteId = added.artifacts.notes[0].id;
        const edited = PracticeManager.saveGeneralNoteEntry(page.id, "two", noteId);

        expect(edited.artifacts.notes).toHaveLength(1);
        expect(edited.artifacts.notes[0].text).toBe("two");
        expect(PracticeManager.saveGeneralNoteEntry("nope", "x")).toBeNull();
    });

    test("deletes an entry and then the whole note", () => {
        const page = PracticeManager.createGeneralNote("Ideas", "text");
        const noteId = page.artifacts.notes[0].id;

        expect(PracticeManager.deleteGeneralNoteEntry(page.id, noteId)).toBe(true);
        expect(PracticeManager.deleteGeneralNoteEntry(page.id, noteId)).toBe(false);
        expect(PracticeManager.deleteGeneralNoteEntry("nope", noteId)).toBe(false);
        expect(PracticeManager.deleteGeneralNote(page.id)).toBe(true);
        expect(PracticeManager.deleteGeneralNote(page.id)).toBe(false);
    });
});

describe("PracticeManager journal storage recovery", () => {
    const loadFresh = () => {
        let mod;
        jest.isolateModules(() => {
            mod = require("../practiceManager");
        });
        return mod.PracticeManager;
    };

    test("falls back to an empty journal when stored data is not valid JSON", () => {
        localStorage.setItem(JOURNAL_STORAGE_KEY, "{not json");

        const manager = loadFresh();

        expect(manager.journal.pages).toEqual({});
        expect(manager.journal.generalNotes).toEqual([]);
    });

    test("does not replace malformed initial storage with an empty journal and new notes", () => {
        const original = "{bad-journal";
        localStorage.setItem(JOURNAL_STORAGE_KEY, original);
        const manager = loadFresh();

        expect(manager.getGeneralNotes()).toEqual([]);
        expect(manager.createGeneralNote("New", "Text")).toBeNull();
        expect(manager.saveJournalNote(makeProblem(1), "Text", "Why?")).toBeNull();
        manager.ensureJournalPage(makeProblem(1));
        expect(localStorage.getItem(JOURNAL_STORAGE_KEY)).toBe(original);

        // A deliberate clear or repaired journal permits new work again.
        localStorage.removeItem(JOURNAL_STORAGE_KEY);
        expect(manager.createGeneralNote("New", "Text")).not.toBeNull();
        expect(
            loadFresh()
                .getGeneralNotes()
                .map(note => note.title)
        ).toEqual(["New"]);
    });

    test("adds the general notes list to a journal saved before that feature existed", () => {
        localStorage.setItem(
            JOURNAL_STORAGE_KEY,
            JSON.stringify({ version: 1, pages: { 1: { level: 1 } } })
        );

        const manager = loadFresh();

        expect(manager.journal.generalNotes).toEqual([]);
        expect(manager.journal.pages["1"]).toEqual({ level: 1 });
    });
});

describe("PracticeManager progress storage recovery", () => {
    const loadFresh = () => {
        let mod;
        jest.isolateModules(() => {
            mod = require("../practiceManager");
        });
        return mod.PracticeManager;
    };

    test("falls back to an empty progress object when stored data is not valid JSON", () => {
        localStorage.setItem(STORAGE_KEY, "{not json");

        const manager = loadFresh();

        expect(manager.progress).toEqual({});
    });

    test("falls back to an empty progress object when stored data is an array or primitive", () => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(["invalid", "structure"]));

        const manager = loadFresh();

        expect(manager.progress).toEqual({});
    });

    test("loads valid progress successfully from storage", () => {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ 1: { complete: true, badges: ["b1"] } })
        );

        const manager = loadFresh();

        expect(manager.progress).toEqual({ 1: { complete: true, badges: ["b1"] } });
    });
});

describe("PracticeManager save error tolerance", () => {
    test("does not throw when localStorage.setItem fails during save", () => {
        const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });

        expect(() => {
            PracticeManager.save();
        }).not.toThrow();
        expect(setItem).toHaveBeenCalledWith(STORAGE_KEY, expect.any(String));

        setItem.mockRestore();
    });

    test("does not throw when localStorage.setItem fails during saveJournal", () => {
        const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });

        expect(() => {
            PracticeManager.saveJournal();
        }).not.toThrow();
        expect(setItem).toHaveBeenCalledWith(JOURNAL_STORAGE_KEY, expect.any(String));

        setItem.mockRestore();
    });
});

describe("PracticeManager across tabs", () => {
    // Separate module instances model two open tabs sharing one localStorage.
    const openTab = () => {
        let manager;
        jest.isolateModules(() => {
            manager = require("../practiceManager").PracticeManager;
        });
        return manager;
    };

    test("an idle badge monitor cannot undo another tab's completed lesson", () => {
        const a = openTab();
        const b = openTab();
        const lesson = makeProblem(1);
        a.completeLevel(lesson, [badge("first")], [lesson]);

        const write = jest.spyOn(Storage.prototype, "setItem");
        try {
            b.awardLevelBadges(lesson, []);
            expect(write).not.toHaveBeenCalled();
        } finally {
            write.mockRestore();
        }

        expect(openTab().getLevelRecord(1)).toEqual({ complete: true, badges: ["first"] });
    });

    test("completing different lessons across tabs awards the island badge", () => {
        const a = openTab();
        const b = openTab();
        const lessons = [makeProblem(1), makeProblem(2, { bigBadge: BIG_BADGE })];
        a.completeLevel(lessons[0], [], lessons);
        const result = b.completeLevel(lessons[1], [], lessons);

        expect(result.newBigBadges).toEqual([BIG_BADGE]);
        const fresh = openTab();
        expect(fresh.isLevelComplete(1)).toBe(true);
        expect(fresh.isLevelComplete(2)).toBe(true);
        expect(fresh.getBigBadges()).toEqual([BIG_BADGE.id]);
    });

    test("earning another badge preserves completion and only reports new badges", () => {
        const a = openTab();
        const b = openTab();
        const lesson = makeProblem(1);
        a.completeLevel(lesson, [badge("first")], [lesson]);

        const awarded = b.awardLevelBadges(lesson, [badge("first"), badge("second")]);

        expect(awarded).toEqual([badge("second")]);
        expect(openTab().getLevelRecord(1)).toEqual({
            complete: true,
            badges: ["first", "second"]
        });
    });

    test("a later completion does not restore progress cleared in another tab", () => {
        const lessons = [makeProblem(1), makeProblem(2, { bigBadge: BIG_BADGE })];
        openTab().completeLevel(lessons[0], [], lessons);
        const stale = openTab();
        localStorage.removeItem(STORAGE_KEY);
        stale.completeLevel(lessons[1], [], lessons);

        const fresh = openTab();
        expect(fresh.isLevelComplete(1)).toBe(false);
        expect(fresh.isLevelComplete(2)).toBe(true);
        expect(fresh.getBigBadges()).toEqual([]);
    });

    test("unreadable progress is preserved and unsaved awards are not announced", () => {
        const tab = openTab();
        const lesson = makeProblem(1, { bigBadge: BIG_BADGE });
        localStorage.setItem(STORAGE_KEY, "{bad json");
        const result = tab.completeLevel(lesson, [badge("first")], [lesson]);
        expect(result).toEqual({ newBadges: [], newBigBadges: [] });
        expect(localStorage.getItem(STORAGE_KEY)).toBe("{bad json");
    });

    test("keeps session completion and badges when initially unavailable storage recovers", () => {
        const read = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("Storage unavailable");
        });
        const lesson = makeProblem(1, { bigBadge: BIG_BADGE });
        let tab;
        try {
            tab = openTab();
            tab.completeLevel(lesson, [badge("first")], [lesson]);
        } finally {
            read.mockRestore();
        }

        expect(tab.awardLevelBadges(lesson, [badge("first")])).toEqual([badge("first")]);
        expect(tab.awardLevelBadges(lesson, [badge("first")])).toEqual([]);
        const fresh = openTab();
        expect(fresh.getLevelRecord(1)).toEqual({ complete: true, badges: ["first"] });
        expect(fresh.getBigBadges()).toEqual([BIG_BADGE.id]);
    });

    test("the first successful read preserves stored progress alongside session awards", () => {
        localStorage.setItem(STORAGE_KEY, "{bad json");
        const tab = openTab();
        const lesson = makeProblem(1);
        tab.awardLevelBadges(lesson, [badge("first")]);
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ 1: true, 2: true }));
        tab.awardLevelBadges(lesson, []);

        const fresh = openTab();
        expect(fresh.getLevelRecord(1)).toEqual({ complete: true, badges: ["first"] });
        expect(fresh.isLevelComplete(2)).toBe(true);
    });

    test("the monitor retries a failed write once and then stays idle", () => {
        const tab = openTab();
        const lesson = makeProblem(1);
        const write = jest.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            const awarded = tab.awardLevelBadges(lesson, [badge("first")]);
            expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
            expect(tab.awardLevelBadges(lesson, [])).toEqual([badge("first")]);
            expect(tab.awardLevelBadges(lesson, [badge("first")])).toEqual([]);
            expect(write).toHaveBeenCalledTimes(2);
            expect(awarded).toEqual([]);
            expect(openTab().getLevelBadges(1)).toEqual(["first"]);
        } finally {
            write.mockRestore();
        }
    });

    test("a retry reports pending and newly earned badges together without duplicates", () => {
        const tab = openTab();
        const lesson = makeProblem(1);
        const first = badge("first");
        const second = badge("second");
        const write = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            expect(tab.awardLevelBadges(lesson, [first])).toEqual([]);
            expect(tab.awardLevelBadges(lesson, [first])).toEqual([]);
        } finally {
            write.mockRestore();
        }

        expect(tab.awardLevelBadges(lesson, [first, second])).toEqual([first, second]);
        expect(tab.awardLevelBadges(lesson, [first, second])).toEqual([]);
    });

    test("a retry in another lesson does not announce the first lesson's badge there", () => {
        const tab = openTab();
        const write = jest.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            tab.awardLevelBadges(makeProblem(1), [badge("first")]);
            expect(tab.awardLevelBadges(makeProblem(2), [])).toEqual([]);
            expect(tab.awardLevelBadges(makeProblem(1), [])).toEqual([badge("first")]);
            expect(tab.awardLevelBadges(makeProblem(1), [])).toEqual([]);
            expect(write).toHaveBeenCalledTimes(2);
        } finally {
            write.mockRestore();
        }
    });

    test("retrying the last lesson reports the island badge only after its save succeeds", () => {
        const tab = openTab();
        const lesson = makeProblem(1, { bigBadge: BIG_BADGE });
        const setItem = Storage.prototype.setItem;
        const write = jest
            .spyOn(Storage.prototype, "setItem")
            .mockImplementationOnce(setItem)
            .mockImplementationOnce(() => {
                throw new Error("QuotaExceededError");
            });
        try {
            expect(tab.completeLevel(lesson, [], [lesson]).newBigBadges).toEqual([]);
            const first = openTab();
            expect(first.isLevelComplete(1)).toBe(true);
            expect(first.getBigBadges()).toEqual([]);
            expect(tab.completeLevel(lesson, [], [lesson]).newBigBadges).toEqual([BIG_BADGE]);
            expect(openTab().getBigBadges()).toEqual([BIG_BADGE.id]);
            expect(tab.completeLevel(lesson, [], [lesson]).newBigBadges).toEqual([]);
        } finally {
            write.mockRestore();
        }
    });

    test("another tab's saved island badge cancels the pending announcement", () => {
        const tab = openTab();
        const lesson = makeProblem(1, { bigBadge: BIG_BADGE });
        tab.completeLevel(makeProblem(1), [], [lesson]);
        const write = jest.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            expect(tab.awardBigBadges(lesson, [lesson])).toEqual([]);
            expect(openTab().awardBigBadges(lesson, [lesson])).toEqual([BIG_BADGE]);
            expect(tab.awardBigBadges(lesson, [lesson])).toEqual([]);
        } finally {
            write.mockRestore();
        }
    });

    test("a reset after a failed write cancels the pending retry", () => {
        const lesson = makeProblem(1);
        const tab = openTab();
        tab.completeLevel(lesson, [], [lesson]);
        const write = jest.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            tab.awardLevelBadges(lesson, [badge("first")]);
            localStorage.removeItem(STORAGE_KEY);
            expect(tab.awardLevelBadges(lesson, [])).toEqual([]);
            expect(write).toHaveBeenCalledTimes(1);
            expect(tab.isLevelComplete(1)).toBe(false);
            expect(tab.awardLevelBadges(lesson, [badge("other")])).toEqual([badge("other")]);
        } finally {
            write.mockRestore();
        }
    });

    test("a write between refresh and save prevents a false badge announcement", () => {
        const tab = openTab();
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ 2: true }));
        // Only the refresh sees the old value. The save sees the other tab's write.
        const read = jest.spyOn(Storage.prototype, "getItem").mockReturnValueOnce(null);
        try {
            expect(tab.awardLevelBadges(makeProblem(1), [badge("first")])).toEqual([]);
            expect(tab.awardLevelBadges(makeProblem(1), [])).toEqual([]);
            expect(openTab().progress).toEqual({ 2: true });
        } finally {
            read.mockRestore();
        }
    });

    test("saving different general notes from already-open tabs preserves both", () => {
        const a = openTab();
        const b = openTab();
        const clock = jest.spyOn(Date, "now").mockReturnValue(1798045000000);
        try {
            const first = a.createGeneralNote("Tab A", "first");
            const second = b.createGeneralNote("Tab B", "second");
            expect(first.id).not.toBe(second.id);
            expect(
                openTab()
                    .getGeneralNotes()
                    .map(n => n.title)
                    .sort()
            ).toEqual(["Tab A", "Tab B"]);
            expect(
                a
                    .getGeneralNotes()
                    .map(n => n.title)
                    .sort()
            ).toEqual(["Tab A", "Tab B"]);
        } finally {
            clock.mockRestore();
        }
    });

    test("saving into the same lesson preserves earlier notes and a different lesson", () => {
        const a = openTab();
        const b = openTab();
        a.saveJournalNote(makeProblem(1), "A", "Why?");
        b.saveJournalNote(makeProblem(1), "B", "Why?");
        a.saveJournalNote(makeProblem(2), "C", "Why?");
        const fresh = openTab();
        expect(fresh.getJournalPage(1).artifacts.notes.map(n => n.text)).toEqual(["A", "B"]);
        expect(fresh.getJournalPage(2).artifacts.notes.map(n => n.text)).toEqual(["C"]);
    });

    test("renaming and editing an entry from one tab leaves the other tab's addition intact", () => {
        const a = openTab();
        const note = a.createGeneralNote("Before", "original");
        const entry = note.artifacts.notes[0].id;
        const b = openTab();
        a.saveGeneralNoteEntry(note.id, "another thought");
        b.updateGeneralNoteTitle(note.id, "After");
        b.saveGeneralNoteEntry(note.id, "revised", entry);
        const result = openTab().getGeneralNote(note.id);
        expect(result.title).toBe("After");
        expect(result.artifacts.notes.map(n => n.text)).toEqual(["revised", "another thought"]);
    });

    test("deleting entries in one tab does not resurrect them in another tab", () => {
        const a = openTab();
        const problem = makeProblem(1);
        const page = a.saveJournalNote(problem, "old", "Why?");
        const lessonId = page.artifacts.notes[0].id;
        const note = a.createGeneralNote("Ideas", "old");
        const generalId = note.artifacts.notes[0].id;
        const b = openTab();
        expect(a.deleteJournalNote(problem, lessonId)).toBe(true);
        expect(a.deleteGeneralNoteEntry(note.id, generalId)).toBe(true);
        expect(b.saveJournalNote(problem, "stale edit", "Why?", lessonId)).toBeNull();
        expect(b.saveGeneralNoteEntry(note.id, "stale edit", generalId)).toBeNull();
        b.createGeneralNote("Other", "keep");
        const fresh = openTab();
        expect(fresh.getJournalPage(1).artifacts.notes).toEqual([]);
        expect(fresh.getGeneralNote(note.id).artifacts.notes).toEqual([]);
    });

    test("deleting a page or clearing storage is not undone by a stale tab", () => {
        const a = openTab();
        const page = a.createGeneralNote("Remove");
        const b = openTab();
        expect(a.deleteGeneralNote(page.id)).toBe(true);
        expect(b.updateGeneralNoteTitle(page.id, "stale title")).toBeNull();
        b.createGeneralNote("Keep");
        expect(
            openTab()
                .getGeneralNotes()
                .map(n => n.title)
        ).toEqual(["Keep"]);
        localStorage.removeItem(JOURNAL_STORAGE_KEY);
        a.createGeneralNote("After clear");
        expect(
            openTab()
                .getGeneralNotes()
                .map(n => n.title)
        ).toEqual(["After clear"]);
    });

    test("loads a legacy journal written after another tab opened", () => {
        const a = openTab();
        localStorage.setItem(
            JOURNAL_STORAGE_KEY,
            JSON.stringify({ version: 1, pages: { 3: { level: 3, title: "Legacy" } } })
        );
        a.createGeneralNote("Current");
        expect(openTab().getJournalPage(3).title).toBe("Legacy");
    });

    test("changed malformed storage neither replaces memory nor gets overwritten", () => {
        const a = openTab();
        a.createGeneralNote("Keep");
        const valid = localStorage.getItem(JOURNAL_STORAGE_KEY);
        localStorage.setItem(JOURNAL_STORAGE_KEY, "{broken");
        expect(a.getGeneralNotes().map(n => n.title)).toEqual(["Keep"]);
        expect(a.createGeneralNote("New")).toBeNull();
        expect(a.saveJournalNote(makeProblem(3), "Keep this text", "Why?")).toBeNull();
        a.ensureJournalPage(makeProblem(3));
        expect(a.getJournalPage(3)).toBeNull();
        expect(localStorage.getItem(JOURNAL_STORAGE_KEY)).toBe("{broken");

        // A restored good value lets the tab resume normal operations.
        localStorage.setItem(JOURNAL_STORAGE_KEY, valid);
        expect(a.createGeneralNote("New")).not.toBeNull();
        expect(
            openTab()
                .getGeneralNotes()
                .map(n => n.title)
                .sort()
        ).toEqual(["Keep", "New"]);
    });

    test("a failed lesson-note write does not permanently create a blank page", () => {
        const a = openTab();
        const storage = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            expect(a.saveJournalNote(makeProblem(1), "First note", "Why?")).toBeNull();
            expect(a.getJournalPage(1)).toBeNull();
            expect(a.ensureJournalPage(makeProblem(1)).artifacts.notes).toEqual([]);
            expect(a.getJournalPage(1)).toBeNull();
        } finally {
            storage.mockRestore();
        }
        a.saveJournalNote(makeProblem(1), "First note", "Why?");
        expect(
            openTab()
                .getJournalPage(1)
                .artifacts.notes.map(note => note.text)
        ).toEqual(["First note"]);
    });

    test("does not overwrite data when another tab saves after this tab read", () => {
        const a = openTab();
        const b = openTab();
        a.journal.generalNotes.push({ id: "local-draft", title: "Unsaved" });
        b.createGeneralNote("Remote");
        expect(a.saveJournal()).toBe(false);
        expect(
            openTab()
                .getGeneralNotes()
                .map(n => n.title)
        ).toEqual(["Remote"]);
        expect(a.getGeneralNotes().map(n => n.title)).toEqual(["Unsaved"]);
        expect(a.createGeneralNote("Do not overwrite")).toBeNull();
        expect(
            openTab()
                .getGeneralNotes()
                .map(n => n.title)
        ).toEqual(["Remote"]);
    });

    test("rolls back a failed explicit creation so retry creates only one note", () => {
        const a = openTab();
        const storage = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });
        try {
            expect(a.createGeneralNote("Unsaved", "some text")).toBeNull();
            expect(a.getGeneralNotes()).toEqual([]);
        } finally {
            storage.mockRestore();
        }
        expect(a.createGeneralNote("Unsaved", "some text")).not.toBeNull();
        expect(
            openTab()
                .getGeneralNotes()
                .map(n => n.title)
        ).toEqual(["Unsaved"]);
    });
});
