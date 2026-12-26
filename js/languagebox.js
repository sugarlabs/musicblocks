// Copyright (c) 2018-21 Walter Bender
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

//A dropdown for selecting language

/*
   global _
*/

/* exported LanguageBox */

class LanguageBox {
    /**
     * @constructor
     */
    constructor(activity) {
        this.activity = activity;
        this._language = activity.storage.languagePreference;
    }

    /**
     * @public
     * @returns {void}
     */
    enUS_onclick() {
        this._language = "enUS";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    enUK_onclick() {
        this._language = "enUK";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    ko_onclick() {
        this._language = "ko";
        this.hide();
    }

    /**
     * Safely reads the currently persisted kanaPreference from activity.storage.
     * @private
     * @returns {string|null}
     */
    _readKanaPreference() {
        try {
            return (
                (this.activity && this.activity.storage && this.activity.storage.kanaPreference) ||
                null
            );
        } catch (e) {
            return null;
        }
    }

    /**
     * Checks whether the newly selected language matches the currently saved
     * language preference, accounting for loader/activity startup normalization
     * that stores "ja-kanji" / "ja-kana" as languagePreference="ja" plus
     * kanaPreference="kanji" | "kana".
     * @private
     * @param {string|null} savedLanguage - Previously saved languagePreference.
     * @param {string|null} savedKana - Previously saved kanaPreference.
     * @returns {boolean}
     */
    _isSameLanguage(savedLanguage, savedKana) {
        if (savedLanguage === this._language) {
            return true;
        }
        if (savedLanguage === "ja") {
            if (this._language === "ja-kanji" && savedKana === "kanji") {
                return true;
            }
            if (this._language === "ja-kana" && savedKana === "kana") {
                return true;
            }
        }
        return false;
    }

    /**
     * @public
     * @returns {void}
     */
    ja_onclick() {
        this._previousKanaPreference = this._readKanaPreference();
        this._language = "ja-kanji";
        // Guard against SecurityError if activity.storage points to restricted storage.
        try {
            this.activity.storage.kanaPreference = "kanji";
        } catch (e) {
            // Continue switching language even if preference cannot be persisted.
        }
        if (typeof window !== "undefined" && typeof window._resetKanaCache === "function") {
            window._resetKanaCache();
        }
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    kana_onclick() {
        this._previousKanaPreference = this._readKanaPreference();
        this._language = "ja-kana";
        // Guard against SecurityError if activity.storage points to restricted storage.
        try {
            this.activity.storage.kanaPreference = "kana";
        } catch (e) {
            // Continue switching language even if preference cannot be persisted.
        }
        if (typeof window !== "undefined" && typeof window._resetKanaCache === "function") {
            window._resetKanaCache();
        }
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    es_onclick() {
        this._language = "es";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    de_onclick() {
        this._language = "de";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    fr_onclick() {
        this._language = "fr";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    it_onclick() {
        this._language = "it";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    pt_onclick() {
        this._language = "pt";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    zhCN_onclick() {
        this._language = "zh_CN";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    th_onclick() {
        this._language = "th";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    hi_onclick() {
        this._language = "hi";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    ta_onclick() {
        this._language = "ta";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    ibo_onclick() {
        this._language = "ibo";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    ar_onclick() {
        this._language = "ar";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    he_onclick() {
        this._language = "he";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    te_onclick() {
        this._language = "te";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    tr_onclick() {
        this._language = "tr";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    az_onclick() {
        this._language = "az";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    ayc_onclick() {
        this._language = "ayc";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    quz_onclick() {
        this._language = "quz";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    bn_onclick() {
        this._language = "bn";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    gug_onclick() {
        this._language = "gug";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    ur_onclick() {
        this._language = "ur";
        this.hide();
    }

    /**
     * @public
     * @returns {void}
     */
    OnClick() {
        this.reload();
    }

    /**
     * @protected
     * @returns {void}
     */
    _reloadWindow() {
        window.location.reload();
    }

    /**
     * @public
     * @returns {void}
     */
    reload() {
        const reloadWindow = () => {
            this._reloadWindow();
        };

        if (
            !this.activity ||
            (typeof this.activity.saveLocally !== "function" &&
                typeof this.activity.saveSessionAsync !== "function")
        ) {
            reloadWindow();
            return;
        }

        try {
            if (typeof this.activity.saveSessionAsync === "function") {
                this.activity
                    .saveSessionAsync()
                    .then(() => reloadWindow())
                    .catch(error => {
                        console.error(error);
                    });
                return;
            }

            const saveResult = this.activity.saveLocally();
            if (saveResult && typeof saveResult.then === "function") {
                saveResult
                    .then(() => {
                        reloadWindow();
                    })
                    .catch(error => {
                        console.error(error);
                    });
                return;
            }
        } catch (e) {
            console.error(e);
            return;
        }

        reloadWindow();
    }

    hide() {
        const MSGPrefix = "<a href='#' class='language-link'>";
        const MSGSuffix = "</a>";
        const MSG = {
            default: _("Refresh your browser to change your language preference."),
            enUS: "Refresh your browser to change your language preference.",
            enUK: "Refresh your browser to change your language preference.",
            de: "Aktualisieren Sie Ihren Browser, um Ihre Spracheinstellung zu ändern.",
            fr: "Actualisez votre navigateur pour modifier votre préférence linguistique.",
            it: "Aggiorna il browser per modificare la tua preferenza linguistica.",
            ja: "言語を変えるには、ブラウザをこうしんしてください。",
            kana: "げんごを かえるには、ブラウザを こうしんしてください。",
            ko: "언어 기본 설정을 변경하려면 브라우저를 새로 고치십시오.",
            es: "Actualice su navegador para cambiar su preferencia de idioma.",
            pt: "Atualize seu navegador para alterar sua preferência de idioma.",
            zh_CN: "刷新浏览器以更改您的语言偏好",
            th: "รีเฟรชเบราเซอร์เพื่อเปลี่ยนการตั้งค่าภาษาของคุณ",
            hi: "अपनी भाषा की वरीयता बदलने के लिए अपना ब्राउज़र ताज़ा करें",
            ta: "உங்கள் மொழி விருப்பத்தை மாற்ற உலாவியை புதுப்பிக்கவும்.",
            te: "మీ భాష ప్రాధాన్యతను మార్చడానికి మీ బ్రౌజర్‌ని రిఫ్రెష్ చేయండి.",
            tr: "dil tercihinizi değiştirmek için tarayıcınızı yenileyin",
            az: "dil seçiminizi dəyişmək üçün brauzerinizi yeniləyin",
            ibo: "Mee ka nchọgharị gị gbanwee mmasị asụsụ gị.",
            ar: "حدث المتصفح لتغيير تفضيلات اللغة.",
            he: "רענן את הדפדפן כדי לשנות את העדפת השפה שלך.",
            ayc: "Actualice su navegador para cambiar su preferencia de idioma.",
            quz: "Actualice su navegador para cambiar su preferencia de idioma.",
            bn: "ভাষা পরিবর্তন করতে আপনার ব্রাউজার রিফ্রেশ করুন।",
            gug: "Actualice su navegador para cambiar su preferencia de idioma.",
            ur: "اپنی زبان کی ترجیح کو تبدیل کرنے کے لئے اپنے براؤزر کو تازہ دم کریں۔"
        };
        // Guard against SecurityError when localStorage is restricted or disabled.
        let savedLanguagePreference = null;
        try {
            savedLanguagePreference = localStorage.getItem("languagePreference");
        } catch (e) {
            // Fall back to null so language selection still proceeds.
        }

        const previousKanaPreference =
            this._previousKanaPreference !== undefined
                ? this._previousKanaPreference
                : this._readKanaPreference();
        this._previousKanaPreference = undefined;

        if (this._isSameLanguage(savedLanguagePreference, previousKanaPreference)) {
            this.activity.textMsg(_("Music Blocks is already set to this language."));
        } else {
            // Guard against SecurityError if activity.storage points to restricted storage.
            try {
                this.activity.storage.languagePreference = this._language;
            } catch (e) {
                this.activity.textMsg(_("Could not save language preference."));
                return;
            }

            if (
                this._language === "ja-kana" ||
                (this._language === "ja" && this._readKanaPreference() === "kana")
            ) {
                this.activity.textMsg(MSGPrefix + MSG["kana"] + MSGSuffix);
            } else {
                const msgKey =
                    typeof this._language === "string" && this._language.includes("ja")
                        ? this._language.split("-")[0]
                        : this._language;
                const refreshMsg = Object.prototype.hasOwnProperty.call(MSG, msgKey)
                    ? MSG[msgKey]
                    : MSG.default;

                this.activity.textMsg(MSGPrefix + refreshMsg + MSGSuffix);
            }
        }

        const languageLinks = document.querySelectorAll(".language-link");

        languageLinks.forEach(link => {
            if (link && (!link.dataset || !link.dataset.listenerAttached)) {
                link.addEventListener("click", () => this.OnClick());
                if (link.dataset) {
                    link.dataset.listenerAttached = "true";
                }
            }
        });
    }
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = LanguageBox;
}
