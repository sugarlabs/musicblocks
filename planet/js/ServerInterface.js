// Copyright (c) 2017 Euan Ong
// Copyright (c) 2026 Music Blocks Contributors (Git backend adapter)
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   RequestManager, CacheManager
*/
/*
   exported

   ServerInterface
*/

/**
 * ServerInterface
 *
 * Talks to the new Express + SQLite backend instead of the legacy PHP server.
 * Keeps the same class name and public API so no other file needs to change.
 *
 * ── Key design decisions ──────────────────────────────────────────────────
 *
 * 1. Response normalisation
 *    Every public method returns data in the same shape the existing UI
 *    classes (GlobalPlanet, GlobalCard, ProjectViewer, Publisher) already
 *    expect:  { success: bool, data: ... }
 *
 * 2. TagsManifest built from SQLite, not hardcoded
 *    getTagManifest() calls GET /allRepos to collect all distinct topics
 *    from the live database and builds a TagsManifest object dynamically.
 *    Connectivity is detected from whether that request succeeds.
 *
 * 3. Thumbnail lazy-loading
 *    hasThumbnail (0/1) in every project row; image URL only injected when
 *    hasThumbnail===1.  getThumbnailUrl() returns the REST path used as src.
 *
 * 4. Ownership keys in localStorage
 *    POST /create returns a plain-text key that must be kept by the client.
 *    Stored as  mb_git_key_<repoName>  in localStorage.
 *
 * 5. Two-step publish
 *    addProject()     → POST /create  (visible=0, key saved)
 *    publishProject() → POST /publish (verifyOwner, visible=1)
 *    Publisher.js calls both in sequence.
 *
 * 6. Fork creates a GitHub repo immediately
 *    forkProject() calls POST /fork so the fork is persisted on GitHub and
 *    a new ownership key is returned.
 *
 * ─────────────────────────────────────────────────────────────────────────
 */
class ServerInterface {
    /**
     * @param {Object} Planet - The Planet root object passed by Planet.js
     */
    constructor(Planet) {
        this.Planet = Planet;

        // Base URL for the Express backend.
        // Override via window.MB_GIT_BACKEND_URL (set in env.js) for local dev or staging.
        // Falls back to the production deployment on containers.sugarlabs.org.
        this.BaseURL =
            (window.MB_GIT_BACKEND_URL || "https://git-planet.sugarlabs.org") + "/api/github";

        this.ConnectionFailureData = { success: false, error: "ERROR_CONNECTION_FAILURE" };

        // A GET that hasn't answered by then is treated as a connection failure.
        this.RequestTimeout = 20000;

        // Per-request rate limiting / retry (reuse existing RequestManager)
        this.requestManager = new RequestManager({
            minDelay: 300,
            maxRetries: 3,
            baseRetryDelay: 1000,
            maxConcurrent: 4
        });

        // IndexedDB cache (reuse existing CacheManager)
        this.cacheManager = new CacheManager({
            dbName: "MusicBlocksGitCache",
            metadataExpiry: 30 * 60 * 1000, // 30 minutes
            projectExpiry: 7 * 24 * 60 * 60 * 1000, // 7 days
            maxCacheSize: 200
        });

        this.cacheInitialized = false;
        this.projectVersions = new Map();
        this.metadataWrites = new Map();

        // Number of repos sampled when building the topic manifest
        this._TOPIC_SAMPLE_LIMIT = 200;

        // localStorage key prefix for ownership keys
        this._KEY_PREFIX = "mb_git_key_";

        this.APIKey = window.MB_PLANET_API_KEY || null;
        this.URL = window.MB_PLANET_URL || "";
        this.disablePlanetCache = this.shouldDisablePlanetCache();
    }

    shouldDisablePlanetCache() {
        return window.MB_ENV !== "production";
    }

    request(data, callback) {
        if (this.APIKey) {
            data["api-key"] = this.APIKey;
        }
        if (typeof jQuery !== "undefined" && jQuery.ajax) {
            jQuery
                .ajax({
                    type: "POST",
                    url: this.URL || this.BaseURL,
                    data: data,
                    dataType: "json"
                })
                .done(res => callback(res))
                .fail(() => callback(this.ConnectionFailureData));
        } else {
            callback(this.ConnectionFailureData);
        }
    }

    async throttledRequest(data, callback) {
        if (this.requestManager) {
            try {
                await this.requestManager.throttledRequest(data, resolve => {
                    this.request(data, result => {
                        resolve();
                        callback(result);
                    });
                });
            } catch (err) {
                console.error("[ServerInterface] throttledRequest error:", err);
                callback(this.ConnectionFailureData);
            }
        } else {
            this.request(data, callback);
        }
    }

    convertFile(From, To, Data, callback) {
        const obj = {
            action: "convertFile",
            From: From,
            To: To,
            Data: Data
        };
        this.throttledRequest(obj, callback);
    }

    // ── Initialisation ─────────────────────────────────────────────────────

    async init() {
        if (!this.disablePlanetCache) {
            this._initCache().catch(err =>
                console.warn("[ServerInterface] Cache init failed (non-fatal):", err)
            );
        }
        console.debug("[ServerInterface] Initialised — backend:", this.BaseURL);
    }

    async _initCache() {
        if (!this.cacheInitialized) {
            this.cacheInitialized = await this.cacheManager.init();
        }
        return this.cacheInitialized;
    }

    // ── Internal fetch helpers ─────────────────────────────────────────────

    /**
     * Low-level GET — returns parsed JSON or null on network error.
     * @param {string} path  e.g. "/allRepos?page=1"
     * @param {boolean} [includeStatus=false] Preserve HTTP status for non-OK responses.
     * @returns {Promise<any|null|{__httpError: boolean, status: number}>}
     */
    async _get(path, includeStatus = false) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.RequestTimeout);
        try {
            const res = await fetch(this.BaseURL + path, {
                method: "GET",
                cache:
                    path.startsWith("/allRepos?") || path.startsWith("/search?")
                        ? "no-store"
                        : "default",
                headers: { Accept: "application/json" },
                signal: controller.signal
            });
            if (!res.ok) {
                console.warn(`[ServerInterface] GET ${path} → HTTP ${res.status}`);

                if (includeStatus) {
                    return {
                        __httpError: true,
                        status: res.status
                    };
                }

                return null;
            }
            return await res.json();
        } catch (err) {
            console.error(`[ServerInterface] GET ${path} failed:`, err);
            return null;
        } finally {
            clearTimeout(timer);
        }
    }

    /**
     * Fetches rows [start, end) from a list endpoint that pages by page number
     * and limit. GlobalPlanet asks for windows that don't start on a page
     * boundary (Load More advances by 24 but asks for 25), so a window can span
     * two pages: fetch each and keep only the requested rows.
     *
     * @param {Function} pathFor  (page, limit) => request path
     * @param {number}   start    zero-based start index
     * @param {number}   end      exclusive end index
     * @returns {Promise<Object|null>}  { data: [...] }, or the failed response
     */
    async _getWindow(pathFor, start, end) {
        const limit = end - start;
        if (limit <= 0) return { data: [] };

        const firstPage = Math.floor(start / limit) + 1;
        const lastPage = Math.floor((end - 1) / limit) + 1;
        const rows = [];

        for (let page = firstPage; page <= lastPage; page++) {
            const response = await this._get(pathFor(page, limit));
            if (!response || !Array.isArray(response.data)) return response;
            rows.push(...response.data);
            // A short page is the last one, so there is nothing after it.
            if (response.data.length < limit) break;
        }

        const skip = start - (firstPage - 1) * limit;
        return { data: rows.slice(skip, skip + limit) };
    }

    async readEditResponse(res) {
        const failedEdit = (status, data) => ({
            success: false,
            status,
            error:
                typeof data?.error === "string" && data.error
                    ? data.error
                    : typeof data?.message === "string" && data.message
                      ? data.message
                      : `HTTP_${status}`,
            // /edit checks ownership (including a missing repo, 404) before
            // writing. Failures in the write itself surface as 500.
            ...([400, 401, 403, 404].includes(status) ? {} : { uncertain: true })
        });
        let data;
        try {
            data = res.ok ? await res.json() : JSON.parse(await res.text());
        } catch (_) {
            // Status still distinguishes pre-write rejection from a lost reply.
        }
        if (!res.ok) return failedEdit(res.status, data);
        if (
            data?.message === "Project updated successfully" &&
            !data.error &&
            data.success !== false
        )
            return { success: true };
        return {
            success: false,
            status: res.status,
            uncertain: true,
            error:
                typeof data?.error === "string" && data.error ? data.error : "EDIT_RESULT_UNCERTAIN"
        };
    }

    /**
     * Low-level POST / PUT — returns parsed JSON or null on network error.
     * @param {string}         path
     * @param {Object}         body
     * @param {"POST"|"PUT"}   method
     * @param {boolean}        [withTimeout=false] Apply the request deadline.
     * @returns {Promise<any|null>}
     */
    async _post(path, body, method = "POST", withTimeout = false) {
        const controller = withTimeout ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), this.RequestTimeout) : null;
        const isEdit = path === "/edit" && method === "PUT";
        try {
            const res = await fetch(this.BaseURL + path, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify(body),
                ...(controller ? { signal: controller.signal } : {})
            });
            if (isEdit) return await this.readEditResponse(res);
            if (!res.ok) {
                const text = await res.text().catch(() => "");
                console.warn(`[ServerInterface] ${method} ${path} → HTTP ${res.status}`, text);
                try {
                    return JSON.parse(text);
                } catch (_) {
                    return null;
                }
            }
            return await res.json();
        } catch (err) {
            console.error(`[ServerInterface] ${method} ${path} failed:`, err);
            return isEdit ? { ...this.ConnectionFailureData, uncertain: true } : null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    // ── Ownership key helpers ──────────────────────────────────────────────

    /** Saves the ownership key for a repo in localStorage. */
    saveKey(repoName, key) {
        try {
            localStorage.setItem(this._KEY_PREFIX + repoName, key);
        } catch (e) {
            console.warn("[ServerInterface] Could not save key to localStorage:", e);
        }
    }

    /** Retrieves the stored ownership key for a repo, or null if not found. */
    getKey(repoName) {
        try {
            return localStorage.getItem(this._KEY_PREFIX + repoName);
        } catch (e) {
            return null;
        }
    }

    /** Returns true if this browser owns the given repo. */
    ownsRepo(repoName) {
        return this.getKey(repoName) !== null;
    }

    // ── Thumbnail helpers ──────────────────────────────────────────────────

    /**
     * Returns the REST URL to fetch a project thumbnail.
     * Only call when hasThumbnail === 1.
     * @param {string} repoName
     * @returns {string}
     */
    getThumbnailUrl(repoName) {
        const updatedAt = this.Planet.GlobalPlanet?.cache[repoName]?.ProjectLastUpdated;
        const version =
            updatedAt === null || updatedAt === undefined
                ? ""
                : `?v=${encodeURIComponent(updatedAt)}`;
        return `${this.BaseURL}/thumbnail/${encodeURIComponent(repoName)}${version}`;
    }

    // ── Response normalisers ───────────────────────────────────────────────

    /**
     * Converts a raw SQLite project row into the shape GlobalPlanet.cache expects.
     * @param {Object} row  - project row from /project/:repoName or /allRepos
     * @returns {Object}    - normalised project cache entry
     */
    _normaliseProjectRow(row) {
        const tags = row.theme
            ? row.theme
                  .split(",")
                  .map(t => t.trim().toLowerCase())
                  .filter(Boolean)
            : [];

        return {
            // Identity
            repoName: row.repoName,
            planetId: row.planetId || null,

            // Display fields (legacy names expected by UI classes)
            ProjectName: row.projectName || "",
            ProjectDescription: row.description || "",
            ProjectCreatorName: row.creatorName || "",
            ProjectTags: tags,
            ProjectIsMusicBlocks: row.isMusicBlocks ?? 1,

            // Stats
            ProjectLikes: row.likes || 0,
            ProjectDownloads: row.downloads || 0,

            // Dates
            ProjectCreatedDate: row.createdAt || null,
            ProjectLastUpdated: row.updatedAt || null,

            // Thumbnail: GlobalCard lazy-loads this via IntersectionObserver
            // using the hasThumbnail flag.  ProjectImage is only set here for
            // legacy data-URL images (migrated projects without a REST thumbnail).
            ProjectImage: row.hasThumbnail !== 1 && row.projectImage ? row.projectImage : null,

            // Loaded lazily by downloadProject()
            ProjectData: null,

            // Metadata flags
            hasThumbnail: row.hasThumbnail || 0,
            visible: row.visible || 0,
            isMigrated: row.isMigrated || 0
        };
    }

    /**
     * Converts a paginated /allRepos or /search response into
     * [ [repoName, updatedAt], ... ] — the format GlobalPlanet.addProjects() uses.
     *
     * Also pre-populates GlobalPlanet.cache so the per-project getProjectDetails()
     * round-trip is skipped for rows already present in the page.
     *
     * @param {Object} apiResponse  - { data: [], meta: {} }
     * @returns {{ success: boolean, data: Array }}
     */
    _normaliseProjectList(apiResponse) {
        if (!apiResponse || !Array.isArray(apiResponse.data)) {
            return this.ConnectionFailureData;
        }

        const Planet = this.Planet;

        // Pre-populate GlobalPlanet.cache from the list response
        const cache = Planet.GlobalPlanet?.cache;
        if (cache) {
            for (const row of apiResponse.data) {
                const existing = cache[row.repoName];
                if (
                    !existing ||
                    existing.metadataStale ||
                    (row.updatedAt !== undefined &&
                        row.updatedAt !== null &&
                        (existing.ProjectLastUpdated === undefined ||
                            existing.ProjectLastUpdated === null ||
                            row.updatedAt > existing.ProjectLastUpdated))
                ) {
                    cache[row.repoName] = this._normaliseProjectRow(row);
                }
            }
        }

        // Use the winning version so an older overlap cannot trigger a stale detail fetch.
        const list = apiResponse.data.map(row => [
            row.repoName,
            cache?.[row.repoName]?.ProjectLastUpdated ?? row.updatedAt
        ]);
        return { success: true, data: list };
    }

    // ── Tag manifest — built dynamically from SQLite topics ───────────────

    /**
     * Probes the backend for connectivity and builds a TagsManifest from
     * the distinct topics present in the live SQLite database.
     *
     * Manifest format (matches what GlobalTag / Publisher expect):
     *   { "music": { TagName: "Music", IsTagUserAddable: "1", IsDisplayTag: "1" }, ... }
     *
     * Keys are lowercase topic strings, not legacy numeric IDs.
     *
     * @param {Function} callback  called with { success: bool, data: manifest }
     */
    async getTagManifest(callback) {
        try {
            const manifestResponse = await this._get("/tagManifest");
            if (
                manifestResponse &&
                manifestResponse.success &&
                manifestResponse.data &&
                !Array.isArray(manifestResponse.data)
            ) {
                callback({ success: true, data: manifestResponse.data });
                return;
            }

            const response =
                manifestResponse && Array.isArray(manifestResponse.data)
                    ? manifestResponse
                    : await this._get(
                          `/allRepos?page=1&limit=${this._TOPIC_SAMPLE_LIMIT}&sort=likes`
                      );

            if (!response || !Array.isArray(response.data)) {
                callback(this.ConnectionFailureData);
                return;
            }

            // Count topic occurrences across all sampled projects
            const topicCounts = {};
            for (const row of response.data) {
                if (!row.theme) continue;
                for (const rawTopic of row.theme.split(",")) {
                    const topic = rawTopic.trim().toLowerCase();
                    if (topic) topicCounts[topic] = (topicCounts[topic] || 0) + 1;
                }
            }

            // Sort by usage; mark the top N as primary display tags
            const PRIMARY_TAG_LIMIT = 8;
            const sortedTopics = Object.entries(topicCounts).sort((a, b) => b[1] - a[1]);

            const manifest = {};
            let primaryCount = 0;

            for (const [topic, count] of sortedTopics) {
                const isDisplay = primaryCount < PRIMARY_TAG_LIMIT;
                manifest[topic] = {
                    TagName: topic.charAt(0).toUpperCase() + topic.slice(1),
                    IsTagUserAddable: "1",
                    IsDisplayTag: isDisplay ? "1" : "0",
                    usageCount: count
                };
                if (isDisplay) primaryCount++;
            }

            callback({ success: true, data: manifest });
        } catch (err) {
            console.error("[ServerInterface] getTagManifest error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // ── Browse ─────────────────────────────────────────────────────────────

    /**
     * Fetches a page of public projects from SQLite.
     * Maps the legacy signature (tags, sort, start, end) to the REST API.
     *
     * @param {string|null}  tags      "ALL_PROJECTS" | "USER_PROJECTS" | JSON tag array
     * @param {string} sort "RECENT" | "CREATED" | "LIKED" | "DOWNLOADED" | "ALPHABETICAL"
     * @param {number}       start     zero-based start index
     * @param {number}       end       exclusive end index
     * @param {Function}     callback  called with { success, data: [[repoName, updatedAt], ...] }
     */
    async downloadProjectList(tags, sort, start, end, callback) {
        const requestId = this.Planet.GlobalPlanet?._requestId;
        try {
            const sortMap = {
                RECENT: "updatedAt",
                CREATED: "createdAt",
                LIKED: "likes",
                DOWNLOADED: "downloads",
                ALPHABETICAL: "projectName"
            };
            const sortParam = sortMap[sort] || "updatedAt";

            // Resolve topic filter from tag array (JSON string, Array, or comma-separated string)
            let topicParam = "";
            if (tags && tags !== "ALL_PROJECTS" && tags !== "USER_PROJECTS") {
                let tagArray = [];
                if (Array.isArray(tags)) {
                    tagArray = tags;
                } else {
                    try {
                        const parsed = JSON.parse(tags);
                        tagArray = Array.isArray(parsed) ? parsed : [parsed];
                    } catch (_) {
                        tagArray = typeof tags === "string" ? tags.split(",") : [tags];
                    }
                }

                const cleanedTags = tagArray
                    .map(t => String(t).trim().toLowerCase())
                    .filter(Boolean);

                if (cleanedTags.length > 0) {
                    topicParam = `&topic=${cleanedTags.map(encodeURIComponent).join(",")}`;
                }
            }

            // MY PROJECTS: filter by keys stored in localStorage
            if (tags === "USER_PROJECTS") {
                callback({ success: true, data: this._getOwnedProjectList().slice(start, end) });
                return;
            }

            const response = await this._getWindow(
                (page, limit) =>
                    `/allRepos?page=${page}&limit=${limit}&sort=${sortParam}${topicParam}`,
                start,
                end
            );

            if (requestId !== this.Planet.GlobalPlanet?._requestId) return;
            callback(this._normaliseProjectList(response));
        } catch (err) {
            console.error("[ServerInterface] downloadProjectList error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    /**
     * Returns [[repoName, updatedAt]] for every project this browser owns
     * (keys stored in localStorage with the mb_git_key_ prefix).
     *
     * localStorage holds no updatedAt, so a project already in GlobalPlanet.cache
     * reports the one cached for it, and addProjects() doesn't fetch its details again.
     * @returns {Array}
     */
    _getOwnedProjectList() {
        const list = [];
        const cache = this.Planet?.GlobalPlanet?.cache ?? {};
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith(this._KEY_PREFIX)) {
                    const repoName = key.slice(this._KEY_PREFIX.length);
                    list.push([repoName, cache[repoName]?.ProjectLastUpdated ?? null]);
                }
            }
        } catch (_) {
            /* localStorage unavailable */
        }
        return list;
    }

    // ── Search ─────────────────────────────────────────────────────────────

    /**
     * Full-text search using the SQLite FTS5 index (BM25 ranking).
     *
     * @param {string}   query     search string
     * @param {string}   sort      ignored for search (BM25 handles ranking)
     * @param {number}   start     zero-based start index
     * @param {number}   end       exclusive end index
     * @param {Function} callback  called with { success, data }
     */
    async searchProjects(query, sort, start, end, callback) {
        const requestId = this.Planet.GlobalPlanet?._requestId;
        if (!query || !query.trim()) {
            callback({ success: true, data: [] });
            return;
        }

        try {
            const q = encodeURIComponent(query.trim());
            const response = await this._getWindow(
                (page, limit) => `/search?q=${q}&page=${page}&limit=${limit}`,
                start,
                end
            );

            if (requestId !== this.Planet.GlobalPlanet?._requestId) return;
            callback(this._normaliseProjectList(response));
        } catch (err) {
            console.error("[ServerInterface] searchProjects error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // ── Project detail ─────────────────────────────────────────────────────

    /**
     * Fetches full metadata for one project from SQLite.
     * Checks IDB cache first; caches successful responses.
     *
     * @param {string}   repoName   GitHub repo slug
     * @param {Function} callback   called with { success, data: normalisedRow }
     * @param {boolean}  [skipCache=false] if true, bypasses metadata cache
     */
    async getProjectDetails(repoName, callback, skipCache = false) {
        const version = this.projectVersions.get(repoName);
        const superseded = () => version !== this.projectVersions.get(repoName);
        try {
            await this._initCache();
            const pending = this.metadataWrites.get(repoName);
            if (pending) await pending;
            if (superseded()) return callback(this.ConnectionFailureData);
            if (!skipCache) {
                const cached = await this.cacheManager.getMetadata(repoName);
                if (superseded()) return callback(this.ConnectionFailureData);
                if (cached) {
                    callback({ success: true, data: cached });
                    return;
                }
            }

            const response = await this._get(`/project/${encodeURIComponent(repoName)}`, true);
            if (superseded()) return callback(this.ConnectionFailureData);

            if (response?.__httpError && response.status === 404) {
                await this._queueMetadataWrite(repoName, () =>
                    this.cacheManager.deleteMetadata(repoName)
                );
                if (superseded()) return callback(this.ConnectionFailureData);

                callback({
                    success: false,
                    error: "PROJECT_NOT_FOUND"
                });
                return;
            }

            if (!response || response.error || response.__httpError) {
                if (skipCache) {
                    const fallback = await this.cacheManager.getMetadata(repoName);
                    if (fallback && !superseded()) {
                        callback({ success: true, data: fallback });
                        return;
                    }
                }
                callback(this.ConnectionFailureData);
                return;
            }

            const normalised = this._normaliseProjectRow(response);
            await this._queueMetadataWrite(repoName, () =>
                this.cacheManager.cacheMetadata(repoName, normalised)
            );
            if (superseded()) return callback(this.ConnectionFailureData);

            callback({ success: true, data: normalised });
        } catch (err) {
            console.error("[ServerInterface] getProjectDetails error:", err);
            if (skipCache && !superseded()) {
                try {
                    const fallback = await this.cacheManager.getMetadata(repoName);
                    if (fallback && !superseded()) {
                        callback({ success: true, data: fallback });
                        return;
                    }
                } catch {
                    // Ignore fallback error and return connection failure
                }
            }
            callback(this.ConnectionFailureData);
        }
    }

    // ── Project data (raw JSON blocks) ────────────────────────────────────

    /**
     * Downloads the raw projectData.json for a project.
     * Checks IDB cache first; caches successful responses.
     *
     * @param {string}   repoName          GitHub repo slug
     * @param {Function} callback          called with { success, data: projectJSON }
     * @param {string}   [expectedUpdatedAt] expected updatedAt timestamp to validate against cache
     */
    async downloadProject(repoName, callback, expectedUpdatedAt, skipVersionCache = false) {
        const galleryVersion = this.projectVersions.get(repoName);
        const superseded = () => galleryVersion !== this.projectVersions.get(repoName);
        try {
            const version = this._editVersions?.get(repoName);
            const current = () => this._editVersions?.get(repoName) === version;
            if (!version?.stale) await this._initCache();
            const updatedAt = skipVersionCache
                ? null
                : expectedUpdatedAt !== undefined && expectedUpdatedAt !== null
                  ? expectedUpdatedAt
                  : this.Planet?.GlobalPlanet?.cache?.[repoName]?.ProjectLastUpdated || null;

            const cached =
                skipVersionCache || version?.stale || !current() || (galleryVersion && !updatedAt)
                    ? null
                    : updatedAt
                      ? await this.cacheManager.getProject(repoName, updatedAt)
                      : await this.cacheManager.getProject(repoName);
            if (superseded() && current()) return callback(this.ConnectionFailureData);
            if (cached && current()) {
                callback({ success: true, data: cached });
                return;
            }

            const response = await this._get(
                `/getProjectData?repoName=${encodeURIComponent(repoName)}`
            );

            if ((superseded() && current()) || !response || !response.content) {
                callback(this.ConnectionFailureData);
                return;
            }

            if (!current()) return this.downloadProject(repoName, callback, undefined, true);
            const projectData = response.content;
            if (skipVersionCache || version?.stale) {
                callback({ success: true, data: projectData });
                return;
            }
            if (updatedAt) {
                await this.cacheManager.cacheProject(repoName, projectData, updatedAt);
            } else {
                await this.cacheManager.cacheProject(repoName, projectData);
            }

            if (superseded() && current()) return callback(this.ConnectionFailureData);
            if (!current()) {
                this._invalidateEditedProject(repoName);
                return this.downloadProject(repoName, callback, undefined, true);
            }
            callback({ success: true, data: projectData });
        } catch (err) {
            console.error("[ServerInterface] downloadProject error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // ── Create / Publish (two-step flow) ──────────────────────────────────

    /**
     * STEP 1 — Creates a new GitHub repo + SQLite row (visible=0).
     * The returned key is stored in localStorage.
     *
     * @param {string}   serialisedProjectJSON  JSON string from Publisher
     * @param {Function} callback               called with { success, key, repository }
     */
    async addProject(serialisedProjectJSON, callback) {
        // ── Offline guard ────────────────────────────────────────────────
        // If we have no internet, queue the repo creation locally.
        // A placeholder repo ID is assigned so offline commits can still be saved.
        // When back online, _createPendingRepo() will replay POST /create
        // and push all pending commits in order.
        if (this.offlineManager && !this.offlineManager.isOnline) {
            let projectObj;
            try {
                projectObj = JSON.parse(serialisedProjectJSON);
            } catch (e) {
                callback({ success: false, error: "INVALID_PROJECT_JSON" });
                return;
            }

            const projectId = this.Planet?.ProjectStorage?.getCurrentProjectID();
            if (!projectId) {
                callback({ success: false, error: "NO_CURRENT_PROJECT_ID" });
                return;
            }

            const result = await this.offlineManager.queueRepoCreation(projectId, {
                projectName: projectObj.ProjectName || projectObj.projectName || "Untitled",
                description: projectObj.ProjectDescription || projectObj.description || "",
                tags: projectObj.ProjectTags || [],
                creatorName: projectObj.ProjectCreatorName || projectObj.creatorName || "",
                thumbnail: projectObj.thumbnail || projectObj.ProjectImage || ""
            });

            callback(result);
            return;
        }

        // ── Online path (unchanged) ───────────────────────────────────────
        try {
            let projectObj;
            try {
                projectObj = JSON.parse(serialisedProjectJSON);
            } catch (e) {
                callback({ success: false, error: "INVALID_PROJECT_JSON" });
                return;
            }

            const body = {
                projectData: projectObj.ProjectData || projectObj.projectData,
                projectName: projectObj.ProjectName || projectObj.projectName || "Untitled",
                repoName: projectObj.repoName || projectObj.ProjectName || "untitled",
                description: projectObj.ProjectDescription || projectObj.description || "",
                theme:
                    projectObj.theme ||
                    (Array.isArray(projectObj.ProjectTags)
                        ? projectObj.ProjectTags.join(",")
                        : "music"),
                creatorName: projectObj.ProjectCreatorName || projectObj.creatorName || "",
                thumbnail: projectObj.thumbnail || projectObj.ProjectImage || ""
            };

            const response = await this._post("/create", body);

            if (!response || !response.key || !response.repository) {
                callback({ success: false, error: response?.error || "CREATE_FAILED" });
                return;
            }

            this.saveKey(response.repository, response.key);

            callback({ success: true, key: response.key, repository: response.repository });
        } catch (err) {
            console.error("[ServerInterface] addProject error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    /**
     * STEP 2 — Publishes a project to the Global Planet tab (sets visible=1).
     * Requires the ownership key returned by addProject().
     *
     * @param {string}   repoName    repo slug returned by addProject()
     * @param {string}   key         plain-text ownership key
     * @param {Function} callback    called with { success: bool }
     * @param {string}   [projectName]
     * @param {string}   [description]
     * @param {string[]} [tags]
     * @param {string}   [thumbnail] base64 PNG data URL — the canvas state at publish
     *                               time, used as the canonical thumbnail on GitHub
     */
    async publishProject(repoName, key, callback, projectName, description, tags, thumbnail) {
        try {
            const body = { repoName, key };
            if (projectName && typeof projectName === "string" && projectName.trim()) {
                body.projectName = projectName.trim();
            }
            if (description && typeof description === "string") {
                body.description = description.trim();
            }
            if (Array.isArray(tags) && tags.length > 0) {
                body.tags = tags;
            }
            // Include the canvas-at-publish thumbnail so the backend can write
            // the correct image to GitHub (overwriting any blank placeholder).
            if (thumbnail && typeof thumbnail === "string" && thumbnail.startsWith("data:image/")) {
                body.thumbnail = thumbnail;
            }
            const response = await this._post("/publish", body);

            if (!response || response.error) {
                callback({ success: false, error: response?.error || "PUBLISH_FAILED" });
                return;
            }

            callback({ success: true, message: response.message });
        } catch (err) {
            console.error("[ServerInterface] publishProject error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    /**
     * Changes whether a project appears in public Planet listings.
     * The backend verifies ownership using the key returned by /create.
     * @param {string} repoName
     * @param {boolean} visible
     * @param {Function} callback
     */
    async toggleProjectVisibility(repoName, visible, callback) {
        const key = this.getKey(repoName);
        if (!key) {
            callback({ success: false, error: "MISSING_OWNERSHIP_KEY" });
            return;
        }

        try {
            const response = await this._post(
                "/toggleVisibility",
                { repoName, key, visible },
                "PUT",
                true
            );
            if (!response || response.error || response.success === false) {
                callback({ success: false, error: response?.error || "VISIBILITY_UPDATE_FAILED" });
                return;
            }
            callback({ success: true, visible });
        } catch (_) {
            callback(this.ConnectionFailureData);
        }
    }

    // ── Edit ───────────────────────────────────────────────────────────────

    /**
     * Commits updated projectData.json to a repo's main branch.
     * Requires the ownership key stored by addProject().
     *
     * @param {string}   repoName
     * @param {string}   key
     * @param {Object}   projectData
     * @param {string}   commitMessage
     * @param {Function} callback
     * @param {boolean} [withTimeout=false] Bound queued offline replay requests.
     */
    async editProject(
        repoName,
        key,
        projectData,
        commitMessage,
        callback,
        withTimeout = false,
        thumbnail
    ) {
        try {
            const response = await this._post(
                "/edit",
                { repoName, key, projectData, commitMessage, ...(thumbnail ? { thumbnail } : {}) },
                "PUT",
                withTimeout
            );

            if (!response || response.error || response.success === false) {
                callback({
                    success: false,
                    error: response?.error || response?.message || "EDIT_FAILED",
                    ...(response?.status ? { status: response.status } : {}),
                    ...(response?.uncertain ? { uncertain: true } : {})
                });
                return;
            }

            // A blocked IndexedDB upgrade must not hold the save queue.
            this._invalidateEditedProject(repoName);
            callback({ success: true });
        } catch (err) {
            console.error("[ServerInterface] editProject error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // Finish any in-flight write before invalidating the same project's metadata.
    async _queueMetadataWrite(repoName, write) {
        const previous = this.metadataWrites.get(repoName);
        const pending = previous ? previous.then(write, write) : write();
        this.metadataWrites.set(repoName, pending);
        try {
            await pending;
        } finally {
            if (this.metadataWrites.get(repoName) === pending) this.metadataWrites.delete(repoName);
        }
    }

    async refreshProjectGallery(repoName) {
        this.projectVersions.set(repoName, (this.projectVersions.get(repoName) || 0) + 1);
        const gallery = this.Planet.GlobalPlanet;
        if (gallery) gallery._requestId = (gallery._requestId ?? 0) + 1;
        // Keep display fields available to an open viewer while the list reloads.
        const cached = gallery?.cache?.[repoName];
        if (cached) {
            gallery.cache[repoName] = {
                ...cached,
                ProjectData: null,
                ProjectLastUpdated: null,
                metadataStale: true
            };
        }
        let projectCleared = false;
        try {
            await this._queueMetadataWrite(repoName, async () => {
                await this._initCache();
                [projectCleared] = await Promise.all([
                    this.cacheManager.cacheProject(repoName, null),
                    this.cacheManager.deleteMetadata(repoName)
                ]);
            });
        } catch (err) {
            console.warn("[ServerInterface] Could not invalidate project cache:", err);
        }

        // An offline startup can leave Planet without a gallery after a successful edit.
        try {
            if (gallery && document.getElementById("global-projects")) {
                await gallery.refreshProjects({ preserveCards: true });
            }
        } catch (err) {
            console.warn("[ServerInterface] Could not refresh gallery:", err);
        }
        return projectCleared;
    }

    async _invalidateEditedProject(repoName) {
        this._editVersions ??= new Map();
        const version = { stale: true };
        this._editVersions.set(repoName, version);
        try {
            if (await this.refreshProjectGallery(repoName)) version.stale = false;
        } catch (error) {
            console.warn("[ServerInterface] Saved project cache invalidation failed:", error);
        }
    }

    // Matching content cannot prove a timed-out PUT completed: it may predate
    // that request. Keep the queue blocked until the backend can identify writes.
    async reconcileEditProject(repoName, projectData, callback) {
        callback({ success: false, error: "EDIT_RESULT_UNCERTAIN", uncertain: true });
    }

    // ── Fork ───────────────────────────────────────────────────────────────

    /**
     * Forks an existing project on GitHub (shallow copy, new repo + new key).
     *
     * @param {string}   sourceRepoName  repo to fork
     * @param {Function} callback        called with { success, repository, key }
     */
    async forkProject(sourceRepoName, callback) {
        try {
            const response = await this._post("/fork", { repositoryName: sourceRepoName });

            if (!response || !response.key || !response.repoName) {
                callback({ success: false, error: response?.error || "FORK_FAILED" });
                return;
            }

            this.saveKey(response.repoName, response.key);

            callback({
                success: true,
                repository: response.repoName,
                key: response.key,
                projectData: response.projectData || null,
                description: response.description || ""
            });
        } catch (err) {
            console.error("[ServerInterface] forkProject error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // ── Like ───────────────────────────────────────────────────────────────

    /**
     * Toggles a like for a project in SQLite.
     * Uses Planet.UserID as the anonymous userId (cookie-based UUID).
     *
     * @param {string}   repoName
     * @param {boolean}  like      true to like, false to unlike
     * @param {Function} callback  called with { success, likes }
     */
    async likeProject(repoName, like, callback) {
        try {
            const userId = this.Planet.UserID || "anon";
            const response = await this._post("/like", { repoName, userId, like }, "POST", true);

            if (!response || response.error) {
                callback({ success: false, error: response?.error || "LIKE_FAILED" });
                return;
            }

            callback({ success: true, likes: response.likes });
        } catch (err) {
            console.error("[ServerInterface] likeProject error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // ── Report ─────────────────────────────────────────────────────────────

    /**
     * Reports a project for moderation (creates a GitHub Issue in mb-moderation).
     *
     * @param {string}   repoName
     * @param {string}   description  reason for the report
     * @param {Function} callback     called with { success: bool }
     */
    async reportProject(repoName, description, callback) {
        try {
            const response = await this._post("/report", { repoName, description });

            if (!response || response.error) {
                callback({ success: false, error: response?.error || "REPORT_FAILED" });
                return;
            }

            callback({ success: true });
        } catch (err) {
            console.error("[ServerInterface] reportProject error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // ── Download ZIP ───────────────────────────────────────────────────────

    /**
     * Triggers a ZIP download of the project via the backend.
     * The browser handles the file-save dialog.
     *
     * @param {string} repoName
     */
    downloadProjectZip(repoName) {
        const url = `${this.BaseURL}/download/${encodeURIComponent(repoName)}`;
        const a = document.createElement("a");
        a.href = url;
        a.download = `${repoName}.zip`;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    // ── Commit history ─────────────────────────────────────────────────────

    /**
     * Returns the git commit history for a project.
     *
     * @param {string}   repoName
     * @param {Function} callback  called with { success, data: CommitEntry[] }
     */
    async getCommitHistory(repoName, callback) {
        try {
            const response = await this._get(
                `/commitHistory?repoName=${encodeURIComponent(repoName)}`
            );

            if (!Array.isArray(response)) {
                callback(this.ConnectionFailureData);
                return;
            }

            callback({ success: true, data: response });
        } catch (err) {
            console.error("[ServerInterface] getCommitHistory error:", err);
            callback(this.ConnectionFailureData);
        }
    }

    // ── Cache management ───────────────────────────────────────────────────

    async clearCache() {
        return this.cacheManager.clearAll();
    }

    async clearExpiredCache() {
        return this.cacheManager.clearExpired();
    }

    async getStats() {
        return {
            requests: this.requestManager.getStats(),
            cache: await this.cacheManager.getStats()
        };
    }

    // ── Offline-aware commit ───────────────────────────────────────────────

    /**
     * Commits a project — online or offline.
     *
     * Online:  calls editProject() directly. On success, refreshes the local
     *          commit cache so Version History stays current.
     *
     * Offline: calls OfflineCommitManager.saveDraft(). The same commit message
     *          the student typed propagates to GitHub once connectivity returns.
     *          Returns { success: false, offline: true } if the 5-draft cap is hit.
     *
     * The caller (gitDropdown.js) is responsible for showing the correct UI
     * state ("Saving offline…" toast, cap-reached error, etc.)
     *
     * @param {string}   projectId      Planet project ID
     * @param {string}   repoName       GitHub repo slug
     * @param {string}   hashedKey      ownership key
     * @param {*}        projectData    current project data
     * @param {string}   commitMessage  written by the student in the commit modal
     * @param {Function} callback       called with result object
     */
    async commitProject(
        projectId,
        repoName,
        hashedKey,
        projectData,
        commitMessage,
        callback,
        forceOffline = false,
        saveOrder = this.offlineManager?.reserveSave?.(),
        reconcileBeforeRetry = false,
        bridgeSave
    ) {
        const offline = forceOffline || !this.offlineManager?.isOnline;
        const thumbnail = bridgeSave?.thumbnail;

        if (!offline) {
            // ── Online path ──────────────────────────────────────────────
            try {
                const fallback = (uncertain = false) =>
                    new Promise(resolve => {
                        this.commitProject(
                            projectId,
                            repoName,
                            hashedKey,
                            projectData,
                            commitMessage,
                            resolve,
                            true,
                            saveOrder,
                            uncertain === true
                        ).catch(error => {
                            console.error("[ServerInterface] Offline fallback failed:", error);
                            resolve({
                                success: false,
                                offline: true,
                                error: "OFFLINE_DRAFT_SAVE_FAILED"
                            });
                        });
                    });
                const destinationMatches = () =>
                    !bridgeSave ||
                    this.Planet?.ProjectStorage?.data?.Projects?.[projectId]?.GitRepoData
                        ?.repoName === repoName;
                const save = async () => {
                    if (!this.offlineManager.isOnline) return fallback();
                    if (!destinationMatches()) {
                        return { success: false, error: "SAVE_REPOSITORY_CHANGED" };
                    }
                    let result;
                    try {
                        result = await this.offlineManager.dispatchOnline(
                            projectId,
                            projectData,
                            commitMessage,
                            saveOrder,
                            () => {
                                if (!destinationMatches()) {
                                    return { success: false, error: "SAVE_REPOSITORY_CHANGED" };
                                }
                                return new Promise((resolve, reject) => {
                                    Promise.resolve(
                                        this.editProject(
                                            repoName,
                                            hashedKey,
                                            projectData,
                                            commitMessage,
                                            resolve,
                                            true,
                                            ...(thumbnail ? [thumbnail] : [])
                                        )
                                    ).catch(reject);
                                });
                            },
                            repoName
                        );
                    } catch (_) {
                        // Intent persistence failed before dispatch. Store the fallback
                        // while this request still owns its place in the queue.
                        return fallback();
                    }
                    if (
                        result?.error === "LOCAL_COPY_NOT_KEPT" ||
                        result?.error === "SAVE_REPOSITORY_CHANGED" ||
                        ([400, 401, 403, 404].includes(result?.status) && !result.uncertain)
                    )
                        return result;
                    return result?.success ? result : fallback(result?.uncertain === true);
                };
                const result = await this.offlineManager.commitAfterPending(
                    projectId,
                    repoName,
                    hashedKey,
                    save,
                    saveOrder,
                    fallback,
                    destinationMatches
                );

                if (
                    result?.offline ||
                    result?.error === "SAVE_REPOSITORY_CHANGED" ||
                    result?.error === "LOCAL_COPY_NOT_KEPT" ||
                    ([400, 401, 403, 404].includes(result?.status) && !result.uncertain)
                ) {
                    callback(result);
                    return;
                }

                if (result && result.success) {
                    callback(result);
                    // Keep local cache fresh after a successful commit
                    if (this.offlineManager && !result.offline) {
                        try {
                            this.offlineManager
                                .refreshCache(projectId, repoName)
                                .catch(error =>
                                    console.warn(
                                        "[ServerInterface] Saved project cache refresh failed:",
                                        error
                                    )
                                );
                        } catch (error) {
                            console.warn(
                                "[ServerInterface] Saved project cache refresh failed:",
                                error
                            );
                        }
                    }
                    return;
                }

                console.warn(
                    "[ServerInterface] Online commit failed, falling back to offline draft:",
                    result?.error
                );
            } catch (err) {
                console.error("[ServerInterface] commitProject (online) error:", err);
            }
        }

        // ── Offline path (or fallback when online editProject fails) ─────────
        if (!this.offlineManager) {
            callback({ success: false, error: "OFFLINE_MANAGER_NOT_INITIALISED" });
            return;
        }

        // Guard: offline commits require either a real GitHub repo (hashedKey set)
        // or a pending offline repo creation (repoName set by queueRepoCreation).
        // We only block if the project was never registered at all —
        // an empty hashedKey is fine here because it's filled on reconnect.
        const gitData = this.Planet?.ProjectStorage?.data?.Projects?.[projectId]?.GitRepoData;
        const hasPendingRepo =
            !!this.Planet?.ProjectStorage?.data?.Projects?.[projectId]?.pendingRepoCreation;
        if (!gitData?.repoName && !repoName && !hasPendingRepo) {
            callback({
                success: false,
                offline: true,
                error: "NO_REPO_WHILE_OFFLINE",
                message:
                    'This project hasn\'t been saved to GitHub yet. Please connect to the internet and click "Save a spot" first, then you can save commits offline.'
            });
            return;
        }

        const result = await this.offlineManager.saveDraft(
            projectId,
            projectData,
            commitMessage,
            saveOrder,
            reconcileBeforeRetry,
            hashedKey ? repoName : undefined
        );

        if (result.saved) {
            callback({
                success: true,
                offline: true,
                ...(reconcileBeforeRetry ? { uncertain: true } : {})
            });
        } else if (result.reason === "cap") {
            callback({
                success: false,
                offline: true,
                error: "OFFLINE_DRAFT_CAP_REACHED",
                message:
                    "You have reached the maximum of 5 offline saves. Please connect to the internet to sync your changes before saving again."
            });
        } else {
            callback({ success: false, offline: true, error: "OFFLINE_SAVE_FAILED" });
        }
    }

    // ── Offline-aware history ──────────────────────────────────────────────

    /**
     * Returns commit history for the Version History panel.
     *
     * Online:  fetches full GitHub history and refreshes the local cache.
     * Offline: returns the local view (pending drafts + last 3 cached commits).
     *
     * @param {string}   projectId
     * @param {string}   repoName
     * @param {Function} callback  called with { success, data: [], isOffline? }
     */
    async getHistoryForProject(projectId, repoName, callback) {
        const offline = !this.offlineManager?.isOnline;

        if (!offline) {
            // ── Online path ──────────────────────────────────────────────
            try {
                const result = await new Promise(resolve => {
                    this.getCommitHistory(repoName, resolve);
                });

                if (result && result.success) {
                    // Refresh local cache with the latest 3 from GitHub
                    if (this.offlineManager) {
                        await this.offlineManager.refreshCache(projectId, repoName);
                    }
                    callback(result);
                } else {
                    // Fall back to local view if GitHub is unreachable
                    this._fallbackToLocalHistory(projectId, callback);
                }
            } catch (err) {
                console.error("[ServerInterface] getHistoryForProject (online) error:", err);
                this._fallbackToLocalHistory(projectId, callback);
            }
        } else {
            // ── Offline path ─────────────────────────────────────────────
            this._fallbackToLocalHistory(projectId, callback);
        }
    }

    /**
     * Returns the local history view (pending drafts + cached commits).
     * @private
     */
    _fallbackToLocalHistory(projectId, callback) {
        if (!this.offlineManager) {
            callback({ success: true, data: [], isOffline: true });
            return;
        }
        const history = this.offlineManager.getLocalHistory(projectId);
        callback({ success: true, data: history, isOffline: true });
    }

    // ── Offline manager attachment ─────────────────────────────────────────

    /**
     * Attaches an OfflineCommitManager instance.
     * Called by Planet.js after both ServerInterface and OfflineCommitManager
     * are initialised.
     * @param {OfflineCommitManager} manager
     */
    attachOfflineManager(manager) {
        this.offlineManager = manager;
        console.debug("[ServerInterface] OfflineCommitManager attached.");
    }
}

if (typeof module !== "undefined") {
    module.exports = ServerInterface;
}
