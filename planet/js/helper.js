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

// https://davidwalsh.name/javascript-debounce-function
// Returns a function, that, as long as it continues to be invoked, will not
// be triggered. The function will be called after it stops being called for
// N milliseconds. If `immediate` is passed, trigger the function on the
// leading edge, instead of the trailing.

/*
   global

   _, $
*/
/*
   exported

   debounce, getCookie, setCookie, hideOnClickOutside,
   updateCheckboxes
*/

function debounce(func, wait, immediate) {
    let timeout;
    return () => {
        const context = this,
            args = arguments;

        const later = () => {
            timeout = null;
            if (!immediate) func.apply(context, args);
        };

        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func.apply(context, args);
    };
}

function getCookie(cname) {
    const name = `${cname}=`;
    const cookies = document.cookie.split(";");

    for (const cookie of cookies) {
        const entry = cookie.trimStart();

        if (entry.startsWith(name)) {
            const value = entry.substring(name.length);

            try {
                return decodeURIComponent(value);
            } catch (error) {
                if (!(error instanceof URIError)) {
                    throw error;
                }
                return value;
            }
        }
    }
    return "";
}

function setCookie(cname, cvalue, exdays) {
    // from W3Schools
    const d = new Date();
    d.setTime(d.getTime() + exdays * 24 * 60 * 60 * 1000);
    const expires = `expires=${d.toUTCString()}`;
    const isSecure = location.protocol === "https:";
    const flags = isSecure ? ";Secure;SameSite=Strict" : ";SameSite=Strict";
    document.cookie = `${cname}=${cvalue};${expires};path=/${flags}`;
}

function toggleSearch(on) {
    const displayValue = on ? "block" : "none";
    document.getElementById("searchcontainer").style.display = displayValue;
}

function toggleText(id, a, b) {
    const el = document.getElementById(id);

    const currentText = el.textContent || "";
    const updatedText = currentText.includes(a)
        ? currentText.replace(a, b)
        : currentText.replace(b, a);

    el.textContent = updatedText;
}

function toggleExpandable(id, c) {
    const el = document.getElementById(id);
    el.className = el.className === `${c} open` ? c : `${c} open`;
}

const outsideClickListeners = new WeakMap();

function hideOnClickOutside(eles, other, onHide) {
    const validEles = (Array.isArray(eles) ? eles : [eles]).filter(Boolean);
    if (validEles.length === 0) return;

    const anchor = validEles[0];

    if (anchor && outsideClickListeners.has(anchor)) {
        const prevListener = outsideClickListeners.get(anchor);
        document.removeEventListener("click", prevListener);
        outsideClickListeners.delete(anchor);
    }

    // if click not in id, hide
    const outsideClickListener = event => {
        const path = event.path || (event.composedPath && event.composedPath()) || [];
        let ok = false;

        for (let i = 0; i < validEles.length; i++) {
            if (path.includes(validEles[i])) {
                ok = true;
                break;
            }
        }

        if (ok === false) {
            const otherEl = document.getElementById(other);
            if (otherEl) {
                otherEl.style.display = "none";
            }

            if (typeof onHide === "function") {
                onHide();
            }

            removeClickListener();
        }
    };

    const removeClickListener = () => {
        document.removeEventListener("click", outsideClickListener);
        if (anchor) {
            outsideClickListeners.delete(anchor);
        }
    };

    if (anchor) {
        outsideClickListeners.set(anchor, outsideClickListener);
    }

    document.addEventListener("click", outsideClickListener);
}

function updateCheckboxes(id) {
    const elements = document.getElementById(id).querySelectorAll("input:checked");
    const urlel = document.getElementById(id).querySelectorAll("input[type=text]")[0];
    let url = urlel.getAttribute("data-originalurl");

    for (let i = 0; i < elements.length; i++) url += `&${elements[i].name}=True`;

    urlel.value = url;
}

function bindSearchClearButton(inputId, clearId) {
    const input = document.getElementById(inputId);
    const clearButton = document.getElementById(clearId);

    if (!input || !clearButton) return;

    input.addEventListener("input", evt => {
        clearButton.style.display = evt.target.value === "" ? "none" : "initial";
    });
}

$(document).ready(() => {
    $("#publisher").modal();
    $("#deleter").modal();
    $("#unpublisher").modal();
    $("#projectviewer").modal();

    bindSearchClearButton("global-search", "search-close");
    bindSearchClearButton("global-search-2", "search-close-2");

    document.getElementById("local-tab").addEventListener("click", evt => {
        toggleSearch(false);
    });

    document.getElementById("global-tab").addEventListener("click", evt => {
        toggleSearch(true);
    });

    document.getElementById("view-more-chips").addEventListener("click", evt => {
        const showAll = _("Show all tags") + " ▼";
        const showLess = _("Show fewer tags") + " ▲";
        toggleExpandable("morechips", "flexchips");
        toggleText("view-more-chips", showAll, showLess);
    });
});

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        debounce,
        getCookie,
        setCookie,
        toggleText,
        toggleExpandable,
        hideOnClickOutside,
        updateCheckboxes
    };
}
