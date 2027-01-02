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

/* exported PracticeManager */

const STORAGE_KEY = "mb_practice_levels";
const JOURNAL_STORAGE_KEY = "mb_explorer_journal";

const emptyJournal = () => ({ version: 1, pages: {}, generalNotes: [] });

const decodeJournal = raw => {
    if (raw === null) return emptyJournal();
    const stored = JSON.parse(raw);
    if (
        !stored ||
        !stored.version ||
        !stored.pages ||
        typeof stored.pages !== "object" ||
        Array.isArray(stored.pages)
    ) {
        throw new Error("Invalid Explorer Journal");
    }
    if (!Array.isArray(stored.generalNotes)) {
        stored.generalNotes = [];
    }
    return stored;
};

const getInitialJournal = () => {
    let raw;
    try {
        raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
        return { raw, journal: decodeJournal(raw) };
    } catch (e) {
        console.debug("Explorer Journal storage could not be read", e);
        // A malformed initial value is not a valid observed storage baseline.
        // Let readers fall back to a fresh view but never overwrite unread data.
        return { raw: undefined, journal: emptyJournal() };
    }
};

const initialJournal = getInitialJournal();

const journalId = (prefix, existing) => {
    let id = prefix;
    let suffix = 1;
    while (existing.some(item => item.id === id)) {
        id = `${prefix}-${suffix++}`;
    }
    return id;
};

const normalizeGeneralNote = note => {
    const artifacts = note.artifacts || {};

    return {
        id: note.id,
        title: note.title || _("Untitled Note"),
        createdAt: note.createdAt || new Date().toISOString(),
        updatedAt: note.updatedAt || new Date().toISOString(),
        artifacts: {
            notes: Array.isArray(artifacts.notes) ? artifacts.notes : []
        }
    };
};

const PracticeManager = {
    progress: {},
    _progressStorageRaw: undefined,
    _progressSavePending: false,
    _pendingLevelBadges: new Map(),
    _pendingBigBadges: new Set(),
    journal: initialJournal.journal,
    _journalStorageRaw: initialJournal.raw,
    _journalSaveFailed: false,

    getLevelRecord(level) {
        const record = this.progress[level];

        if (record === true) {
            return { complete: true, badges: [] };
        }

        return {
            complete: !!record?.complete,
            badges: Array.isArray(record?.badges) ? record.badges : []
        };
    },

    refreshProgress() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw === this._progressStorageRaw) return;

            const stored = raw === null ? {} : JSON.parse(raw);
            if (!stored || typeof stored !== "object" || Array.isArray(stored)) return;

            const session = this.progress;
            this.progress = stored;
            if (this._progressStorageRaw === undefined && this._progressSavePending) {
                // Before the first successful read, only this session's awards are in memory.
                this.restoreSessionProgress(session);
            } else {
                // A change to a known baseline, including a reset, supersedes stale retries.
                this._progressSavePending = false;
                this._pendingLevelBadges.clear();
                this._pendingBigBadges.clear();
            }
            this._progressStorageRaw = raw;
        } catch (e) {
            console.debug("Practice storage could not be read", e);
        }
    },

    restoreSessionProgress(session) {
        for (const [level, earned] of Object.entries(session)) {
            if (level === "bigBadges") {
                this.progress.bigBadges = [...new Set([...this.getBigBadges(), ...earned])];
                continue;
            }
            const stored = this.getLevelRecord(level);
            this.progress[level] = {
                complete: stored.complete || earned.complete,
                badges: [...new Set([...stored.badges, ...earned.badges])]
            };
        }
    },

    save() {
        this._progressSavePending = true;
        try {
            // Leave unreadable data and changes since the last refresh intact.
            if (localStorage.getItem(STORAGE_KEY) !== this._progressStorageRaw) return false;
            const raw = JSON.stringify(this.progress);
            localStorage.setItem(STORAGE_KEY, raw);
            this._progressStorageRaw = raw;
            this._progressSavePending = false;
            return true;
        } catch (e) {
            console.debug("Practice storage could not be saved", e);
            return false;
        }
    },

    // Tabs can stay open while another tab saves or removes a note. Refresh
    // before applying an operation rather than merging whole stale snapshots.
    refreshJournal() {
        try {
            const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
            if (raw === this._journalStorageRaw) return true;
            if (this._journalSaveFailed) {
                // Keep unsaved local work instead of replacing it with another tab's
                // data. Refuse further persistent writes until the conflict is resolved.
                return false;
            }
            // Validate before marking the new storage as observed. An unrelated
            // corrupt write must not authorize overwriting it with a stale snapshot.
            const journal = decodeJournal(raw);
            this.journal = journal;
            this._journalStorageRaw = raw;
        } catch (e) {
            console.debug("Explorer Journal storage could not be read", e);
            return false;
        }
        return true;
    },

    saveJournal() {
        try {
            // Avoid overwriting a change made after the operation read storage.
            // This check is not an atomic lock across browser tabs.
            if (localStorage.getItem(JOURNAL_STORAGE_KEY) !== this._journalStorageRaw) {
                this._journalSaveFailed = true;
                return false;
            }
            const raw = JSON.stringify(this.journal);
            localStorage.setItem(JOURNAL_STORAGE_KEY, raw);
            this._journalStorageRaw = raw;
            this._journalSaveFailed = false;
            return true;
        } catch (e) {
            this._journalSaveFailed = true;
            console.debug("Explorer Journal storage could not be saved", e);
            return false;
        }
    },

    journalSavepoint() {
        return {
            journal: JSON.parse(JSON.stringify(this.journal)),
            saveFailed: this._journalSaveFailed
        };
    },

    commitJournalChange(savepoint) {
        if (this.saveJournal()) return true;
        // A failed explicit user action keeps the editable text in the form.
        // Roll back the attempted mutation so retrying does not duplicate it.
        this.journal = savepoint.journal;
        this._journalSaveFailed = savepoint.saveFailed;
        return false;
    },

    isLevelComplete(level) {
        return this.getLevelRecord(level).complete;
    },

    getLevelBadges(level) {
        return this.getLevelRecord(level).badges;
    },

    getBigBadges() {
        return Array.isArray(this.progress.bigBadges) ? this.progress.bigBadges : [];
    },

    awardLevelBadges(problem, badges, { complete = false } = {}) {
        this.refreshProgress();
        const record = this.getLevelRecord(problem.level);
        const newBadges = [];

        badges.forEach(badge => {
            if (!record.badges.includes(badge.id)) {
                record.badges.push(badge.id);
                newBadges.push(badge);
            }
        });

        const changed = complete || newBadges.length > 0;
        if (changed) {
            if (complete) record.complete = true;
            this.progress[problem.level] = record;
        }

        // A retry can run after the learner switches lessons. Announce each
        // discovery only in its own lesson, once the write has succeeded.
        const pending = this._pendingLevelBadges.get(problem.level) || [];
        const awards = pending.concat(newBadges);
        if ((changed || this._progressSavePending) && !this.save()) {
            if (newBadges.length) this._pendingLevelBadges.set(problem.level, awards);
            return [];
        }

        this._pendingLevelBadges.delete(problem.level);
        return awards;
    },

    completeLevel(problem, badges, allProblems) {
        const newBadges = this.awardLevelBadges(problem, badges, { complete: true });
        const newBigBadges = this.awardBigBadges(problem, allProblems);

        return { newBadges, newBigBadges };
    },

    getJournalPage(level) {
        this.refreshJournal();
        return this.journal.pages[String(level)] || null;
    },

    getJournalPages() {
        this.refreshJournal();
        return Object.values(this.journal.pages).sort((a, b) => a.level - b.level);
    },

    buildJournalPage(problem) {
        const now = new Date().toISOString();
        const existing = this.journal.pages[String(problem.level)];

        return this.normalizeJournalPage(
            {
                id: `lesson-${problem.level}`,
                level: problem.level,
                completedAt: now,
                ...existing,
                title: problem.journal?.title || problem.title,
                island: problem.journal?.island || problem.island || "",
                learned: Array.isArray(problem.journal?.learned) ? problem.journal.learned : [],
                updatedAt: existing?.updatedAt || now
            },
            problem
        );
    },

    ensureJournalPage(problem) {
        const current = this.refreshJournal();
        const key = String(problem.level);
        const page = this.buildJournalPage(problem);
        if (!current) return page;

        const existing = this.journal.pages[key];
        if (existing && JSON.stringify(existing) === JSON.stringify(page)) return existing;

        const savepoint = this.journalSavepoint();
        this.journal.pages[key] = page;
        this.commitJournalChange(savepoint);
        return page;
    },

    normalizeJournalPage(page, problem) {
        // Keep artifact buckets stable so future drawings, stickers, and media can reuse pages.
        const artifacts = page.artifacts || {};

        return {
            id: page.id || `lesson-${problem.level}`,
            level: Number(page.level || problem.level),
            title: page.title || problem.title,
            island: page.island || problem.island || "",
            learned: Array.isArray(page.learned) ? page.learned : [],
            completedAt: page.completedAt || new Date().toISOString(),
            updatedAt: page.updatedAt || new Date().toISOString(),
            artifacts: {
                notes: Array.isArray(artifacts.notes) ? artifacts.notes : [],
                drawings: Array.isArray(artifacts.drawings) ? artifacts.drawings : [],
                stickers: Array.isArray(artifacts.stickers) ? artifacts.stickers : [],
                badges: Array.isArray(artifacts.badges) ? artifacts.badges : [],
                images: Array.isArray(artifacts.images) ? artifacts.images : [],
                audio: Array.isArray(artifacts.audio) ? artifacts.audio : [],
                videos: Array.isArray(artifacts.videos) ? artifacts.videos : []
            }
        };
    },

    saveJournalNote(problem, text, prompt, noteId) {
        if (!this.refreshJournal()) return null;
        // Prepare page metadata without a separate write. The note and its
        // page are one mutation, so a failed commit rolls back both.
        const savepoint = this.journalSavepoint();
        const page = this.buildJournalPage(problem);
        const trimmedText = String(text || "").trim();
        const now = new Date().toISOString();
        const notes = page.artifacts.notes;
        const existing = notes.find(item => item.id === noteId);
        if (noteId && !existing) return null;
        const note = existing || {
            id: journalId(`note-${problem.level}-${now}`, notes),
            type: "text",
            createdAt: now
        };

        note.prompt = prompt || "What surprised you today?";
        note.text = trimmedText;
        note.updatedAt = now;

        if (!notes.includes(note)) {
            notes.push(note);
        }

        page.updatedAt = now;
        this.journal.pages[String(problem.level)] = page;
        return this.commitJournalChange(savepoint) ? page : null;
    },

    deleteJournalNote(problem, noteId) {
        if (!this.refreshJournal()) return false;
        const page = this.getJournalPage(problem.level);
        if (!page) return false;

        const notes = page.artifacts.notes;
        const index = notes.findIndex(item => item.id === noteId);
        if (index === -1) return false;

        const savepoint = this.journalSavepoint();
        notes.splice(index, 1);
        page.updatedAt = new Date().toISOString();
        this.journal.pages[String(problem.level)] = page;
        return this.commitJournalChange(savepoint);
    },

    getGeneralNotes() {
        this.refreshJournal();
        if (!Array.isArray(this.journal.generalNotes)) {
            this.journal.generalNotes = [];
        }

        return [...this.journal.generalNotes].sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
    },

    getGeneralNote(notePageId) {
        return this.getGeneralNotes().find(item => item.id === notePageId) || null;
    },

    createGeneralNote(title, initialText) {
        if (!this.refreshJournal()) return null;
        const now = Date.now();
        const trimmedTitle = String(title || "").trim() || _("Untitled Note");
        const trimmedText = String(initialText || "").trim();
        const page = normalizeGeneralNote({
            id: journalId(`general-${now}`, this.getGeneralNotes()),
            title: trimmedTitle,
            createdAt: new Date(now).toISOString(),
            updatedAt: new Date(now).toISOString(),
            artifacts: { notes: [] }
        });

        if (trimmedText) {
            page.artifacts.notes.push({
                id: `note-general-${now}`,
                type: "text",
                prompt: _("My thought"),
                text: trimmedText,
                createdAt: new Date(now).toISOString(),
                updatedAt: new Date(now).toISOString()
            });
        }

        if (!Array.isArray(this.journal.generalNotes)) {
            this.journal.generalNotes = [];
        }

        const savepoint = this.journalSavepoint();
        this.journal.generalNotes.unshift(page);
        return this.commitJournalChange(savepoint) ? page : null;
    },

    updateGeneralNoteTitle(notePageId, title) {
        if (!this.refreshJournal()) return null;
        const page = this.journal.generalNotes?.find(item => item.id === notePageId);
        if (!page) return null;

        const savepoint = this.journalSavepoint();
        page.title = String(title || "").trim() || _("Untitled Note");
        page.updatedAt = new Date().toISOString();
        return this.commitJournalChange(savepoint) ? page : null;
    },

    saveGeneralNoteEntry(notePageId, text, noteId) {
        if (!this.refreshJournal()) return null;
        const page = this.journal.generalNotes?.find(item => item.id === notePageId);
        if (!page) return null;

        const trimmedText = String(text || "").trim();
        const now = Date.now();
        const notes = page.artifacts.notes;
        const existing = notes.find(item => item.id === noteId);
        if (noteId && !existing) return null;
        const savepoint = this.journalSavepoint();
        const note = existing || {
            id: journalId(`note-general-${now}`, notes),
            type: "text",
            createdAt: new Date(now).toISOString()
        };

        note.prompt = _("My thought");
        note.text = trimmedText;
        note.updatedAt = new Date(now).toISOString();

        if (!notes.includes(note)) {
            notes.push(note);
        }

        page.updatedAt = new Date(now).toISOString();
        return this.commitJournalChange(savepoint) ? page : null;
    },

    deleteGeneralNoteEntry(notePageId, noteId) {
        if (!this.refreshJournal()) return false;
        const page = this.journal.generalNotes?.find(item => item.id === notePageId);
        if (!page) return false;

        const notes = page.artifacts.notes;
        const index = notes.findIndex(item => item.id === noteId);
        if (index === -1) return false;

        const savepoint = this.journalSavepoint();
        notes.splice(index, 1);
        page.updatedAt = new Date().toISOString();
        return this.commitJournalChange(savepoint);
    },

    deleteGeneralNote(notePageId) {
        if (!this.refreshJournal()) return false;
        if (!Array.isArray(this.journal.generalNotes)) return false;

        const index = this.journal.generalNotes.findIndex(item => item.id === notePageId);
        if (index === -1) return false;

        const savepoint = this.journalSavepoint();
        this.journal.generalNotes.splice(index, 1);
        return this.commitJournalChange(savepoint);
    },

    syncCompletedJournalPages(problems) {
        problems.forEach(problem => {
            if (this.isLevelComplete(problem.level)) {
                this.ensureJournalPage(problem);
            }
        });

        return this.getJournalPages();
    },

    takePendingBigBadges(problem) {
        if (this._progressSavePending || !problem.bigBadge) return [];
        return this._pendingBigBadges.delete(problem.bigBadge.id) ? [problem.bigBadge] : [];
    },

    awardBigBadges(problem, allProblems) {
        if (!problem.bigBadge || !problem.island) return [];

        this.refreshProgress();
        const islandLevels = allProblems.filter(level => level.island === problem.island);
        const islandComplete = islandLevels.every(level => this.isLevelComplete(level.level));

        if (!islandComplete) return [];

        const bigBadges = this.getBigBadges();
        const { id } = problem.bigBadge;
        if (!bigBadges.includes(id)) {
            bigBadges.push(id);
            this.progress.bigBadges = bigBadges;
            this._pendingBigBadges.add(id);
            this._progressSavePending = true;
        }

        // A lesson save or a monitor tick may already have persisted the badge.
        if (this._progressSavePending && this._pendingBigBadges.has(id)) this.save();
        return this.takePendingBigBadges(problem);
    }
};

PracticeManager.refreshProgress();

if (typeof module !== "undefined" && module.exports) {
    module.exports = { PracticeManager };
}
