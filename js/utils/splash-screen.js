// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global requirejs, THIS_IS_TURTLE_BLOCKS, getSplashScreenSrc, LOADING_TEXTS */

document.addEventListener("DOMContentLoaded", function () {
    const readStorage = key => {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    };
    const writeStorage = (key, value) => {
        try {
            localStorage.setItem(key, value);
            return true;
        } catch (e) {
            return false;
        }
    };
    let loadL10nSplashScreen = function () {
        console.debug("The browser is set to " + navigator.language);
        let lang = navigator.language;
        const savedLanguage = readStorage("languagePreference");
        if (savedLanguage) {
            console.debug("Music Blocks is set to " + savedLanguage);
            lang = savedLanguage;
        }

        console.debug("Using " + lang);
        if (lang === undefined) {
            lang = "enUS";
            console.debug("Reverting to " + lang);
        }

        const container = document.getElementById("loading-media");
        if (!container) {
            return;
        }
        let content;
        if (typeof THIS_IS_TURTLE_BLOCKS !== "undefined" && THIS_IS_TURTLE_BLOCKS) {
            const splashSrc =
                typeof getSplashScreenSrc === "function"
                    ? getSplashScreenSrc(true)
                    : "images/logo.svg";
            content = `<img src="${splashSrc}" loading="eager" fetchpriority="high" style="width: 70%; height: 90%; object-fit: contain;" alt="Turtle Blocks animation">`;
        } else if (lang.startsWith("ja")) {
            content = `<img src="loading-animation-ja.png" loading="eager" fetchpriority="high" style="width: 70%; height: 90%; object-fit: contain;" alt="Loading animation">`;
        } else {
            content = `<video loop autoplay muted playsinline fetchpriority="high" style="width: 90%; height: 100%; object-fit: contain;">
            <source src="loading-animation.webm" type="video/webm">
            <source src="loading-animation.mp4" type="video/mp4">
           </video>`;
        }
        container.innerHTML = `<div class="media-wrapper" style="width: 100%; aspect-ratio: 16/9; max-height: 500px; display: flex; justify-content: center; align-items: center;">${content}</div>`;
    };

    loadL10nSplashScreen();

    let splashStopped = false;
    window.stopSplashLoadingText = function () {
        splashStopped = true;
        if (window.splashTimeoutId !== undefined) {
            clearTimeout(window.splashTimeoutId);
            window.splashTimeoutId = undefined;
        }
        if (window.intervalId !== undefined) {
            clearInterval(window.intervalId);
            window.intervalId = undefined;
        }
    };

    requirejs(["utils/utils"], function (_) {
        if (splashStopped) {
            return;
        }
        window.splashTimeoutId = setTimeout(function () {
            window.splashTimeoutId = undefined;
            const loadingText = document.getElementById("loadingText");
            if (splashStopped || !loadingText) {
                return;
            }
            const rawTexts =
                typeof LOADING_TEXTS !== "undefined" && Array.isArray(LOADING_TEXTS)
                    ? LOADING_TEXTS
                    : [
                          "Do, Re, Mi, Fa, Sol, La, Ti, Do",
                          "Loading Music Blocks...",
                          "Reading Music..."
                      ];
            let index = 0;

            const getTranslatedText = function (text) {
                if (
                    typeof window !== "undefined" &&
                    window.i18next &&
                    window.i18next.isInitialized &&
                    typeof _ === "function"
                ) {
                    return _(text);
                }
                return text;
            };

            window.intervalId = setInterval(function () {
                const target = document.getElementById("loadingText");
                if (splashStopped || !target) {
                    window.stopSplashLoadingText();
                    return;
                }
                target.textContent = getTranslatedText(rawTexts[index]);
                index = (index + 1) % rawTexts.length;
            }, 1500);
        }, 3000);
    });

    const languageDropdown = document.getElementById("languagedropdown");
    if (languageDropdown) {
        const langLinks = languageDropdown.querySelectorAll("a");
        langLinks.forEach(link => {
            link.addEventListener("click", function (e) {
                e.preventDefault(); // prevent default <a> behavior
                const selectedLang = this.id; // ID corresponds to language code
                const currentLang = readStorage("languagePreference");
                if (
                    currentLang !== selectedLang &&
                    writeStorage("languagePreference", selectedLang)
                ) {
                    location.reload(); // automatically reload
                }
            });
        });
    }
});
