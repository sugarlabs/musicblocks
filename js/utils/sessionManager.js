/**
 * MusicBlocks v3.6.2
 *
 * @author Lavjeet Kumar Rai
 *
 * @copyright 2026 Lavjeet Kumar Rai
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

/**
 * SessionStorageManager
 * A lightweight, vanilla IndexedDB wrapper dedicated exclusively to saving and
 * loading large MusicBlocks session payloads (which often exceed the 5MB localStorage limit).
 */
class SessionStorageManager {
    constructor() {
        this.dbName = "MusicBlocksSessionDB";
        this.storeName = "sessions";
        this.version = 1;
        this.db = null;
        this._initPromise = null;
    }

    /**
     * Attaches lifecycle handlers so unexpected closures or cross-tab
     * version upgrades invalidate the cached database reference.
     * @param {IDBDatabase} db - The opened IndexedDB connection.
     */
    _attachDbLifecycle(db) {
        if (!db || typeof db !== "object") return;
        db.onclose = () => {
            if (this.db === db) {
                this.db = null;
            }
        };
        db.onversionchange = () => {
            if (this.db === db) {
                this.db = null;
            }
            if (typeof db.close === "function") {
                db.close();
            }
        };
    }

    /**
     * Returns whether an error indicates a closed/closing IndexedDB handle.
     * @param {*} error - Caught error object.
     * @returns {boolean}
     */
    _isClosedConnectionError(error) {
        if (!error) return false;
        if (error.name === "InvalidStateError") return true;
        return typeof error.message === "string" && /closing|closed/i.test(error.message);
    }

    /**
     * Initializes the IndexedDB connection. Deduplicates concurrent callers
     * and clears stale state on close, versionchange, error, or block.
     * @returns {Promise<IDBDatabase>}
     */
    async init() {
        if (this.db) return this.db;
        if (this._initPromise) return this._initPromise;

        let settled = false;
        const promise = new Promise((resolve, reject) => {
            let request;
            try {
                request = indexedDB.open(this.dbName, this.version);
            } catch (error) {
                settled = true;
                this._initPromise = null;
                reject(error);
                return;
            }

            request.onupgradeneeded = event => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.storeName)) {
                    db.createObjectStore(this.storeName, { keyPath: "key" });
                }
            };

            request.onsuccess = event => {
                settled = true;
                const db = event.target.result;
                this.db = db;
                this._attachDbLifecycle(db);
                if (this._initPromise === promise) {
                    this._initPromise = null;
                }
                resolve(db);
            };

            request.onerror = event => {
                settled = true;
                if (this._initPromise === promise) {
                    this._initPromise = null;
                }
                console.error("[SessionStorageManager] Failed to open IndexedDB", event);
                reject(event.target.error);
            };

            request.onblocked = () => {
                settled = true;
                if (this._initPromise === promise) {
                    this._initPromise = null;
                }
                reject(new Error("IndexedDB open request was blocked"));
            };
        });

        if (!settled) {
            this._initPromise = promise;
        }

        return promise;
    }

    /**
     * Executes an IndexedDB transaction, recovering once if the cached
     * database connection was closed unexpectedly.
     * @param {"readonly"|"readwrite"} mode - Transaction mode.
     * @param {(store: IDBObjectStore, resolve: Function, reject: Function, transaction: IDBTransaction) => void} work
     * @returns {Promise<*>}
     */
    async _runTransaction(mode, work) {
        for (let attempt = 0; attempt < 2; attempt++) {
            const db = await this.init();
            try {
                return await new Promise((resolve, reject) => {
                    const transaction = db.transaction([this.storeName], mode);
                    const store = transaction.objectStore(this.storeName);

                    transaction.onerror = event => reject(event.target.error || transaction.error);
                    transaction.onabort = event =>
                        reject(
                            (event && event.target && event.target.error) ||
                                transaction.error ||
                                new Error("Transaction aborted")
                        );

                    work(store, resolve, reject, transaction);
                });
            } catch (error) {
                if (attempt === 0 && this._isClosedConnectionError(error)) {
                    if (this.db === db) {
                        this.db = null;
                    }
                    continue;
                }
                throw error;
            }
        }
    }

    /**
     * Saves the session data to IndexedDB.
     * @param {string} key - The session key (e.g., 'SESSIONMy Project').
     * @param {string} data - The stringified project data.
     * @param {number} timestamp - The Date.now() timestamp when the save was initiated.
     * @returns {Promise<void>}
     */
    async saveSession(key, data, timestamp = Date.now()) {
        try {
            return await this._runTransaction("readwrite", (store, resolve, _reject, tx) => {
                store.put({ key, data, timestamp });
                tx.oncomplete = () => resolve();
            });
        } catch (error) {
            console.error("[SessionStorageManager] Error saving session:", error);
            throw error;
        }
    }

    /**
     * Loads the session data from IndexedDB.
     * @param {string} key - The session key to load.
     * @returns {Promise<{ key: string, data: string, timestamp: number } | null>}
     */
    async loadSession(key) {
        try {
            return await this._runTransaction("readonly", (store, resolve, reject) => {
                const request = store.get(key);
                request.onsuccess = event => {
                    resolve(event.target.result || null);
                };
                request.onerror = event => reject(event.target.error);
            });
        } catch (error) {
            console.error("[SessionStorageManager] Error loading session:", error);
            // On failure, return null so the app can fallback to localStorage
            return null;
        }
    }

    /**
     * Deletes a specific session by key from IndexedDB.
     * @param {string} key - The session key to delete.
     * @returns {Promise<void>}
     */
    async deleteSession(key) {
        try {
            return await this._runTransaction("readwrite", (store, resolve, _reject, tx) => {
                store.delete(key);
                tx.oncomplete = () => resolve();
            });
        } catch (error) {
            console.error("[SessionStorageManager] Error deleting session:", error);
            throw error;
        }
    }

    /**
     * Clears all session data from IndexedDB.
     * @returns {Promise<void>}
     */
    async clearAllSessions() {
        try {
            return await this._runTransaction("readwrite", (store, resolve, _reject, tx) => {
                store.clear();
                tx.oncomplete = () => resolve();
            });
        } catch (error) {
            console.error("[SessionStorageManager] Error clearing sessions:", error);
            throw error;
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = SessionStorageManager;
}
