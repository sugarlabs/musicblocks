// Copyright (c) 2017 Euan Ong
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

   _, hideOnClickOutside, toggleExpandable, updateCheckboxes, ClipboardJS, jQuery, createCardFragment,
   makeKeyboardAccessible
*/
/*
   exported

   GlobalCard
*/

class GlobalCard {
    constructor(Planet) {
        this.Planet = Planet;
        this.ProjectData = null;
        this.id = null;
        this.clipboard = null;
        this._tooltipped = null;
        this._shareRepositionHandler = null;
        this._shareRepositionFrame = null;
        this.PlaceholderMBImage = "images/mbgraphic.png";
        this.PlaceholderTBImage = "images/tbgraphic.png";

        /** @type {IntersectionObserver|null} — disconnected once thumbnail loads */
        this._thumbObserver = null;

        this.renderData = `
            <div class="col no-margin-left s12 m6 l4"> 
                <div class="card" style="height:95%;"> 
                
                    <div class="card-image"> 
                        <img class="project-image project-card-image" alt="${_(
                            "Project thumbnail"
                        )}" id="global-project-image-{ID}" src="images/planetgraphic.png"> 
                        <button type="button" class="btn-floating halfway-fab waves-effect waves-light orange tooltipped" data-position="top" data-delay="50" data-tooltip="${_(
                            "Unpublish project"
                        )}" aria-label="${_("Unpublish project")}" style="display:none;" id="global-project-unpublish-{ID}"><i class="material-icons" aria-hidden="true">cloud_off</i></button>
                    </div> 

                    <div class="card-content"> 
                        <span class="card-title global-title grey-text text-darken-4" id="global-project-title-{ID}"></span> 
                        <div id="global-project-tags-{ID}"> 
                        </div> 
                    </div> 

                    <div class="card-action"> 
                        <div class="flexcontainer"> 
                            <a class="project-icon tooltipped" data-position="bottom" data-delay="50" data-tooltip="${_(
                                "More Details"
                            )}" id="global-project-more-details-{ID}"><i class="material-icons">info</i></a> 
                            <a class="project-icon tooltipped" data-position="bottom" data-delay="50" data-tooltip="${_(
                                "Open in Music Blocks"
                            )}" id="global-project-open-{ID}"><i class="material-icons">launch</i></a>
                            <button type="button" class="project-icon tooltipped" data-position="bottom" data-delay="50" data-tooltip="${_(
                                "Remix project"
                            )}" id="global-project-fork-{ID}"><i class="material-icons">call_split</i></button>
                            <a class="project-icon tooltipped" data-position="bottom" data-delay="50" data-tooltip="${_(
                                "Merge with current project"
                            )}" id="global-project-merge-{ID}"><i class="material-icons">merge_type</i></a> 
                            <a class="project-icon tooltipped" data-position="bottom" data-delay="50" data-tooltip="${_(
                                "Like project"
                            )}" id="global-project-like-{ID}"><i class="material-icons" id="global-like-icon-{ID}"></i><span class="likes-count" id="global-project-likes-{ID}"></span></a>

                            <div class="global-share-container" id="global-share-{ID}">
                                <a class="project-icon tooltipped" data-position="bottom" data-delay="50" data-tooltip="${_(
                                    "Share project"
                                )}" id="global-project-share-{ID}"><i class="material-icons">share</i></a> 
                            
                                <div class="card share-card" id="global-sharebox-{ID}" style="display:none;"> 
                                    <div class="card-content shareurltext"> 
                                            <div class="shareurltitle">${_("Share")}</div> 
                                            <input type="text" name="shareurl" class="shareurlinput" data-originalurl=""> 
                                            <a class="copyshareurl tooltipped" data-clipboard-text="" data-delay="50" data-tooltip="${_(
                                                "Copy link to clipboard"
                                            )}"><i class="material-icons" alt="Copy!">file_copy</i></a>
                                            <div class="shareurl-advanced" id="global-advanced-{ID}"> 
                                                    <div class="shareurltitle">${_("Flags")}</div> 
                                                    <div><input type="checkbox" name="run" id="global-checkboxrun-{ID}" checked><label for="global-checkboxrun-{ID}">${_(
                                                        "Run project on startup."
                                                    )}</label></div> 
                                                    <div><input type="checkbox" name="show" id="global-checkboxshow-{ID}"><label for="global-checkboxshow-{ID}">${_(
                                                        "Show code blocks on startup."
                                                    )}</label></div> 
                                                    <div><input type="checkbox" name="collapse" id="global-checkboxcollapse-{ID}"><label for="global-checkboxcollapse-{ID}">${_(
                                                        "Collapse code blocks on startup."
                                                    )}</label></div> 
                                            </div> 
                                    </div> 

                                    <div class="card-action"> 
                                        <button type="button" id="global-advanced-toggle-{ID}" style="background:none;border:none;color:inherit;cursor:pointer;padding:0;font:inherit">${_(
                                            "Advanced Options"
                                        )}</button> 
                                    </div> 
                                </div> 
                            </div> 
                        </div> 
                    </div> 

                </div> 
            </div> 
         `;
    }

    showToast(message, isError = false) {
        if (this.Planet?.SaveInterface?.showToast) {
            this.Planet.SaveInterface.showToast(message, isError);
        }
    }

    _getAppShareBaseUrl() {
        let loc = window.location;
        try {
            if (window.parent && window.parent !== window && window.parent.location) {
                loc = window.parent.location;
            }
        } catch (e) {
            loc = window.location;
        }

        let pathname = loc.pathname || "/";
        if (/\/planet\/index\.html$/i.test(pathname)) {
            pathname = pathname.replace(/\/planet\/index\.html$/i, "/");
        } else if (/\/planet\/?$/i.test(pathname)) {
            pathname = pathname.replace(/\/planet\/?$/i, "/");
        } else if (/\/index\.html$/i.test(pathname)) {
            pathname = pathname.replace(/\/index\.html$/i, "/");
        } else if (!pathname.endsWith("/")) {
            pathname += "/";
        }

        return `${loc.origin}${pathname}index.html`;
    }

    _getProjectShareUrl() {
        return `${this._getAppShareBaseUrl()}?repo=${encodeURIComponent(this.id)}`;
    }

    unpublish() {
        const Planet = this.Planet;
        const repoName = this.id;
        if (!repoName || !Planet.ServerInterface.ownsRepo(repoName)) {
            Planet.SaveInterface.showToast(
                _("You do not have permission to unpublish this project from this browser."),
                true
            );
            return;
        }

        document.getElementById("unpublisher-title").textContent = this.ProjectData.ProjectName;
        document.getElementById("unpublisher-button").onclick = () => {
            Planet.ServerInterface.toggleProjectVisibility(repoName, false, async result => {
                // Still visible means a publish that overlapped this request won.
                if (!result.success || result.visible) {
                    Planet.SaveInterface.showToast(
                        _("Could not unpublish project. Please try again."),
                        true
                    );
                    if (result.success) Planet.GlobalPlanet.refreshProjects();
                    return;
                }

                let saveFailed = result.cacheCleared === false;
                try {
                    await this._clearLocalPublishedState(Planet, repoName);
                } catch (error) {
                    saveFailed = true;
                    console.error("[GlobalCard] Could not save publication state:", error);
                }

                if (saveFailed) {
                    Planet.SaveInterface.showToast(
                        _("Project unpublished, but the change could not be saved on this device."),
                        true
                    );
                } else {
                    Planet.SaveInterface.showToast(_("Project unpublished."));
                }
                Planet.LocalPlanet.updateProjects();
                Planet.GlobalPlanet.refreshProjects();
            });
        };
        jQuery("#unpublisher").modal("open");
    }

    _getPublishedLocalProjects(Planet, repoName) {
        return Object.entries(Planet.LocalPlanet?.ProjectTable || {})
            .map(([localId, project]) => ({
                localId,
                project,
                published: project?.PublishedData
            }))
            .filter(({ published }) => published?.repoName === repoName);
    }

    async _clearLocalPublishedState(Planet, repoName) {
        const targets = this._getPublishedLocalProjects(Planet, repoName);
        let failure = null;

        for (const { localId, project, published } of targets) {
            const isCurrent = () =>
                Planet.LocalPlanet.ProjectTable?.[localId] === project &&
                project.PublishedData === published;
            if (!isCurrent()) continue;

            try {
                const gitRepo = project.GitRepoData;
                if (!gitRepo?.repoName || gitRepo.repoName === repoName) {
                    await Planet.ProjectStorage.addGitRepoData(
                        localId,
                        repoName,
                        published.ProjectDescription,
                        published.ProjectTags,
                        gitRepo?.hashedKey
                    );
                }
                if (isCurrent()) await Planet.ProjectStorage.addPublishedData(localId, null);
            } catch (error) {
                // Keep going so the other local copies are still cleared.
                failure = failure || error;
            }
        }

        if (failure) throw failure;
    }

    _positionShareCard(shareBox, trigger) {
        const gap = 8;
        const viewportPadding = 12;

        shareBox.classList.remove("share-card-above", "share-card-below");

        // Reset previous constraints before measuring the popup again.
        shareBox.style.maxHeight = "";
        shareBox.style.left = "";
        shareBox.style.right = "";

        const triggerRect = trigger.getBoundingClientRect();
        const shareRect = shareBox.getBoundingClientRect();
        const container = shareBox.offsetParent || shareBox.parentElement;
        const containerRect = container ? container.getBoundingClientRect() : { left: 0 };

        // Keep the popup horizontally inside the viewport.
        const minLeft = viewportPadding;
        const maxLeft = window.innerWidth - viewportPadding - shareRect.width;
        const left = Math.min(Math.max(minLeft, shareRect.left), maxLeft);

        shareBox.style.left = `${left - containerRect.left}px`;
        shareBox.style.right = "auto";

        const spaceBelow = Math.max(0, window.innerHeight - triggerRect.bottom - gap);
        const spaceAbove = Math.max(0, triggerRect.top - gap);

        if (spaceBelow < shareRect.height && spaceAbove > spaceBelow) {
            shareBox.classList.add("share-card-above");
            shareBox.style.maxHeight = `${spaceAbove}px`;
        } else {
            shareBox.classList.add("share-card-below");
            shareBox.style.maxHeight = `${spaceBelow}px`;
        }
    }

    render(previousElement) {
        const Planet = this.Planet;
        const renderCardFragment =
            typeof createCardFragment === "function"
                ? createCardFragment
                : require("./helper").createCardFragment;
        const frag = renderCardFragment(this.renderData, this.id);

        // ── Thumbnail (lazy) ─────────────────────────────────────────────
        // Cards render immediately with a shimmer placeholder.
        // The real thumbnail URL is only fetched when the card scrolls
        // into view (via IntersectionObserver), keeping initial render fast.
        const imageId = `global-project-image-${this.id}`;
        const imgEl = frag.getElementById(imageId);
        const placeholder =
            this.ProjectData.ProjectIsMusicBlocks === 1
                ? this.PlaceholderMBImage
                : this.PlaceholderTBImage;

        const hasThumbnail = this.ProjectData.hasThumbnail;
        const dataUrl = this.ProjectData.ProjectImage;

        if (dataUrl && dataUrl !== "" && !hasThumbnail) {
            // Already in memory (data-URL from migrated project) — apply immediately.
            imgEl.src = dataUrl;
        } else {
            // Show the placeholder + shimmer; lazy-load the real image on scroll.
            imgEl.src = placeholder;
            imgEl.classList.add("mb-thumb-loading");

            if (hasThumbnail === 1 && Planet.ServerInterface.getThumbnailUrl) {
                const realSrc = Planet.ServerInterface.getThumbnailUrl(this.id);
                this._lazyLoadImage(imgEl, realSrc);
            } else {
                // No thumbnail available — remove shimmer right away.
                imgEl.classList.remove("mb-thumb-loading");
            }
        }

        // set tags
        // ProjectTags is now an array of lowercase topic strings (e.g. ["music","math"]).
        // Planet.TagsManifest keys are those same lowercase strings.
        const tagcontainer = frag.getElementById(`global-project-tags-${this.id}`);
        tagcontainer.classList.add("global-tags-container");

        const projectTags = this.ProjectData.ProjectTags || [];
        const visibleTagCount = 3;

        for (let i = 0; i < Math.min(projectTags.length, visibleTagCount); i++) {
            const tag = projectTags[i];
            const chip = document.createElement("div");
            chip.classList.add("chipselect");
            const entry = Planet.TagsManifest && Planet.TagsManifest[tag];
            chip.textContent = entry
                ? _(entry.TagName)
                : _(tag.charAt(0).toUpperCase() + tag.slice(1));
            tagcontainer.appendChild(chip);
        }

        if (projectTags.length > visibleTagCount) {
            const remainingTagCount = projectTags.length - visibleTagCount;
            const moreTags = document.createElement("button");
            moreTags.type = "button";
            moreTags.classList.add("chipselect", "global-tags-more");
            moreTags.textContent = `+${remainingTagCount}`;
            moreTags.title = _("Show all tags");
            moreTags.setAttribute("aria-label", `${_("Show all tags")}: ${remainingTagCount}`);
            moreTags.addEventListener("click", () => {
                Planet.GlobalPlanet.ProjectViewer.open(this.id);
            });
            tagcontainer.appendChild(moreTags);
        }

        // set project title text and tooltip
        const titleEl = frag.getElementById(`global-project-title-${this.id}`);
        titleEl.textContent = this.ProjectData.ProjectName;
        titleEl.title = this.ProjectData.ProjectName;
        // set number of likes
        frag.getElementById(`global-project-likes-${this.id}`).textContent =
            this.ProjectData.ProjectLikes.toString();

        // set view button listener

        frag.getElementById(`global-project-more-details-${this.id}`).addEventListener(
            "click",
            evt => {
                Planet.GlobalPlanet.ProjectViewer.open(this.id);
            }
        );

        // set open button listener

        frag.getElementById(`global-project-open-${this.id}`).addEventListener("click", evt => {
            Planet.GlobalPlanet.openGlobalProject(this.id);
        });

        // set image listener

        frag.getElementById(`global-project-image-${this.id}`).addEventListener("click", evt => {
            Planet.GlobalPlanet.ProjectViewer.open(this.id);
        });

        // set fork button listener
        frag.getElementById(`global-project-fork-${this.id}`).addEventListener("click", evt => {
            Planet.GlobalPlanet.forkGlobalProject(this.id, evt.currentTarget);
        });

        // set merge modify listener

        frag.getElementById(`global-project-merge-${this.id}`).addEventListener("click", evt => {
            Planet.GlobalPlanet.mergeGlobalProject(this.id);
        });

        // set share button listener

        frag.getElementById(`global-project-share-${this.id}`).addEventListener("click", evt => {
            const s = document.getElementById(`global-sharebox-${this.id}`);
            const trigger = evt.currentTarget;
            const card = trigger.closest(".card");

            const stopRepositioning = () => {
                if (this._shareRepositionHandler) {
                    window.removeEventListener("resize", this._shareRepositionHandler);
                    window.removeEventListener("scroll", this._shareRepositionHandler, true);
                    this._shareRepositionHandler = null;
                }

                if (this._shareRepositionFrame !== null) {
                    window.cancelAnimationFrame(this._shareRepositionFrame);
                    this._shareRepositionFrame = null;
                }
            };

            if (s.style.display === "none") {
                s.style.display = "initial";

                if (card) {
                    card.classList.add("share-popup-open");
                }

                this._positionShareCard(s, trigger);

                stopRepositioning();

                this._shareRepositionHandler = () => {
                    if (s.style.display === "none" || this._shareRepositionFrame !== null) {
                        return;
                    }

                    this._shareRepositionFrame = window.requestAnimationFrame(() => {
                        this._shareRepositionFrame = null;

                        if (s.style.display !== "none") {
                            this._positionShareCard(s, trigger);
                        }
                    });
                };

                window.addEventListener("resize", this._shareRepositionHandler);
                window.addEventListener("scroll", this._shareRepositionHandler, true);

                hideOnClickOutside(
                    [document.getElementById(`global-share-${this.id}`)],
                    `global-sharebox-${this.id}`,
                    () => {
                        if (card) {
                            card.classList.remove("share-popup-open");
                        }

                        stopRepositioning();
                    }
                );
            } else {
                s.style.display = "none";

                if (card) {
                    card.classList.remove("share-popup-open");
                }

                stopRepositioning();
            }
        });

        const shareUrl = this._getProjectShareUrl();
        const shareInput = frag.querySelector(".shareurlinput");
        const copyButtonForUrl = frag.querySelector(".copyshareurl");
        if (shareInput) shareInput.setAttribute("data-originalurl", shareUrl);
        if (copyButtonForUrl) {
            copyButtonForUrl.setAttribute("data-clipboard-text", `${shareUrl}&run=True`);
        }

        // set share checkbox listener

        frag.getElementById(`global-checkboxrun-${this.id}`).addEventListener("click", evt => {
            updateCheckboxes(`global-sharebox-${this.id}`);
        });

        frag.getElementById(`global-checkboxshow-${this.id}`).addEventListener("click", evt => {
            updateCheckboxes(`global-sharebox-${this.id}`);
        });

        frag.getElementById(`global-checkboxcollapse-${this.id}`).addEventListener("click", evt => {
            updateCheckboxes(`global-sharebox-${this.id}`);
        });

        // set advanced options toggle listener
        const advancedToggle = frag.getElementById(`global-advanced-toggle-${this.id}`);
        if (advancedToggle) {
            advancedToggle.addEventListener("click", () => {
                toggleExpandable(`global-advanced-${this.id}`, "shareurl-advanced");

                const shareBox = document.getElementById(`global-sharebox-${this.id}`);
                const shareTrigger = document.getElementById(`global-project-share-${this.id}`);

                if (shareBox && shareTrigger) {
                    this._positionShareCard(shareBox, shareTrigger);
                }
            });
        }

        const unpublishButton = frag.getElementById(`global-project-unpublish-${this.id}`);
        if (
            unpublishButton &&
            Planet.GlobalPlanet.searchMode === "USER_PROJECTS" &&
            Planet.ServerInterface?.ownsRepo?.(this.id)
        ) {
            unpublishButton.style.display = "";
            unpublishButton.addEventListener("click", evt => {
                evt.stopPropagation();
                this.unpublish();
            });
        }

        // set like icon
        const likeIconId = `global-like-icon-${this.id}`;

        frag.getElementById(likeIconId).textContent = Planet.ProjectStorage.isLiked(this.id)
            ? "favorite"
            : "favorite_border";
        this._setLikeTooltip(
            frag.getElementById(`global-project-like-${this.id}`),
            Planet.ProjectStorage.isLiked(this.id)
        );

        frag.getElementById(`global-like-icon-${this.id}`).addEventListener("click", evt => {
            this.like();
        });

        this._tooltipped = frag.querySelectorAll(".tooltipped");
        const copyButton = frag.querySelector(".copyshareurl");
        if (typeof makeKeyboardAccessible === "function") {
            makeKeyboardAccessible(frag.getElementById(`global-project-share-${this.id}`));
            makeKeyboardAccessible(copyButton);
        }
        this.element = frag.firstElementChild;
        if (previousElement) previousElement.replaceWith(frag);
        else document.getElementById("global-projects").appendChild(frag);
        jQuery(this._tooltipped).tooltip({ delay: 50 });
        updateCheckboxes(`global-sharebox-${this.id}`);

        if (this.clipboard) {
            this.clipboard.destroy();
        }

        this.clipboard = copyButton ? new ClipboardJS(copyButton) : null;

        if (this.clipboard) {
            this.clipboard.on("success", e => {
                console.info("Copied:", e.text);
                this.showToast(_("Link copied to clipboard!"));
                e.clearSelection();
            });

            this.clipboard.on("error", e => {
                console.warn("Failed to copy to clipboard");
                console.error("Failed to copy:", e.action);
                this.showToast(_("Failed to copy link to clipboard"), true);
            });
        }
    }

    /**
     * Attaches a one-shot IntersectionObserver to the image element.
     * Once the element enters the viewport, the real src is applied
     * and the observer immediately disconnects.
     *
     * @param {HTMLImageElement} imgEl
     * @param {string}           realSrc
     */
    _lazyLoadImage(imgEl, realSrc) {
        if (this._thumbObserver) {
            this._thumbObserver.disconnect();
        }

        this._thumbObserver = new IntersectionObserver(
            (entries, observer) => {
                const entry = entries[0];
                if (!entry.isIntersecting) return;

                // Assign handlers before changing src so cached images
                // (which fire load synchronously) are never missed.
                const image = entry.target;
                const placeholderSrc = image.src;
                image.onload = () => {
                    image.classList.remove("mb-thumb-loading");
                    image.classList.add("mb-thumb-loaded");
                };
                image.onerror = () => {
                    // Network failure — clear handler and restore placeholder.
                    image.onerror = null;
                    image.src = placeholderSrc;
                    image.classList.remove("mb-thumb-loading");
                };
                image.src = realSrc;

                // One-shot: stop observing after the first intersection.
                observer.disconnect();
                this._thumbObserver = null;
            },
            { rootMargin: "100px" }
        );

        this._thumbObserver.observe(imgEl);
    }

    cleanup() {
        if (this._tooltipped) {
            if (this._tooltipped.length > 0) {
                jQuery(this._tooltipped).tooltip("remove");
            }
            this._tooltipped = null;
        }

        if (this._thumbObserver) {
            this._thumbObserver.disconnect();
            this._thumbObserver = null;
        }

        if (this._shareRepositionHandler) {
            window.removeEventListener("resize", this._shareRepositionHandler);
            window.removeEventListener("scroll", this._shareRepositionHandler, true);
            this._shareRepositionHandler = null;
        }

        if (this._shareRepositionFrame !== null) {
            window.cancelAnimationFrame(this._shareRepositionFrame);
            this._shareRepositionFrame = null;
        }

        if (this.clipboard) {
            this.clipboard.destroy();
            this.clipboard = null;
        }

        this.ProjectData = null;
        this.Planet = null;
    }

    like() {
        const Planet = this.Planet;
        const { pendingLikes, cache } = Planet.GlobalPlanet;
        const id = this.id;
        if (pendingLikes.has(id)) return;
        pendingLikes.add(id);
        const like = !Planet.ProjectStorage.isLiked(id);
        const previousCount = this.ProjectData.ProjectLikes;
        this.setLike(like);
        // A refresh may replace the card before the timer or request finishes.
        setTimeout(() => {
            Planet.ServerInterface.likeProject(id, like, data => {
                pendingLikes.delete(id);
                const currentLikes = document.getElementById(`global-project-likes-${id}`);
                const icon = document.getElementById(`global-like-icon-${id}`);
                const liked = data.success ? like : !like;
                if (icon) icon.textContent = liked ? "favorite" : "favorite_border";
                this._refreshLikeTooltip(id, liked);
                if (data.success && Number.isFinite(data.likes)) {
                    if (cache[id]) cache[id].ProjectLikes = data.likes;
                    if (currentLikes) currentLikes.textContent = data.likes.toString();
                } else if (!data.success) {
                    Planet.ProjectStorage.like(id, !like);
                    if (currentLikes)
                        currentLikes.textContent = String(cache[id]?.ProjectLikes ?? previousCount);
                }
            });
        }, 500);
    }

    afterLike(data, like) {
        !data.success && data.error === "ERROR_ACTION_NOT_PERMITTED"
            ? this.setLike(like)
            : this.setLike(like);
    }

    setLike(like) {
        this.Planet.ProjectStorage.like(this.id, like);
        let incr = 1;
        let text = "favorite";

        if (!like) {
            incr = -1;
            text = "favorite_border";
        }

        const l = document.getElementById(`global-project-likes-${this.id}`);
        if (!l) return;
        l.textContent = (parseInt(l.textContent) + incr).toString();
        const iconEl = document.getElementById(`global-like-icon-${this.id}`);
        if (iconEl) iconEl.textContent = text;
        this._refreshLikeTooltip(this.id, like);
    }

    // The tooltip says what clicking the button will do next.
    _setLikeTooltip(button, liked) {
        if (!button) return;
        button.setAttribute("data-tooltip", liked ? _("Unlike project") : _("Like project"));
    }

    // Materialize only reads data-tooltip when the tooltip is set up, so set it up again.
    _refreshLikeTooltip(id, liked) {
        const button = document.getElementById(`global-project-like-${id}`);
        if (!button) return;
        this._setLikeTooltip(button, liked);
        if (typeof jQuery === "function") jQuery(button).tooltip({ delay: 50 });
    }

    init(id) {
        this.id = id;
        this.ProjectData = this.Planet.GlobalPlanet.cache[id];
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { GlobalCard };
}
