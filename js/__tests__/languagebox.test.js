/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Justin Charles
 *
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

const LanguageBox = require("../languagebox");

const mockActivity = {
    storage: {
        languagePreference: "enUS",
        kanaPreference: null
    },
    saveLocally: jest.fn(),
    textMsg: jest.fn()
};

Object.defineProperty(global, "localStorage", {
    value: {
        getItem: jest.fn(),
        setItem: jest.fn()
    },
    writable: true
});

document.querySelectorAll = jest.fn(() => []);

global._ = jest.fn(str => str);

describe("LanguageBox Class", () => {
    let languageBox;

    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.getItem.mockReset();
        // Reset storage to initial state
        mockActivity.storage.languagePreference = "enUS";
        mockActivity.storage.kanaPreference = null;
        mockActivity.saveLocally = jest.fn();
        languageBox = new LanguageBox(mockActivity);
    });

    // ===== CONSTRUCTOR TESTS =====
    describe("Constructor", () => {
        it("should initialize successfully", () => {
            expect(languageBox).toBeDefined();
        });

        it("should have language property initialized", () => {
            expect(languageBox._language).toBeDefined();
        });
    });

    // ===== ONCLICK TEST =====
    describe("OnClick method", () => {
        it("should call reload method when OnClick is called", () => {
            const reloadSpy = jest.spyOn(languageBox, "reload").mockImplementation(() => {});
            languageBox.OnClick();
            expect(reloadSpy).toHaveBeenCalled();
            reloadSpy.mockRestore();
        });

        it("should wait for saveSessionAsync before reloading if it exists", async () => {
            const reloadSpy = jest.spyOn(languageBox, "_reloadWindow").mockImplementation(() => {});
            let resolveSave;
            mockActivity.saveSessionAsync = jest.fn().mockReturnValue(
                new Promise(resolve => {
                    resolveSave = resolve;
                })
            );

            languageBox.reload();

            expect(mockActivity.saveSessionAsync).toHaveBeenCalled();
            expect(mockActivity.saveLocally).not.toHaveBeenCalled();
            expect(reloadSpy).not.toHaveBeenCalled();

            resolveSave();
            await Promise.resolve();
            await Promise.resolve();

            expect(reloadSpy).toHaveBeenCalledTimes(1);
            reloadSpy.mockRestore();
            delete mockActivity.saveSessionAsync;
        });

        it("should not reload and should log error when saveSessionAsync fails", async () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const reloadSpy = jest.spyOn(languageBox, "_reloadWindow").mockImplementation(() => {});
            const saveError = new Error("IndexedDB save failed");
            mockActivity.saveSessionAsync = jest.fn().mockRejectedValue(saveError);

            languageBox.reload();

            await Promise.resolve();
            await Promise.resolve();

            expect(mockActivity.saveSessionAsync).toHaveBeenCalled();
            expect(reloadSpy).not.toHaveBeenCalled();
            expect(consoleSpy).toHaveBeenCalledWith(saveError);

            consoleSpy.mockRestore();
            reloadSpy.mockRestore();
            delete mockActivity.saveSessionAsync;
        });

        it("should wait for saveLocally before reloading if saveSessionAsync is missing", async () => {
            const reloadSpy = jest.spyOn(languageBox, "_reloadWindow").mockImplementation(() => {});
            let resolveSave;
            mockActivity.saveLocally.mockReturnValue(
                new Promise(resolve => {
                    resolveSave = resolve;
                })
            );

            languageBox.reload();

            expect(mockActivity.saveLocally).toHaveBeenCalled();
            expect(reloadSpy).not.toHaveBeenCalled();

            resolveSave();
            await Promise.resolve();
            await Promise.resolve();

            expect(reloadSpy).toHaveBeenCalledTimes(1);
            reloadSpy.mockRestore();
        });

        it("should not reload and should log error when saveLocally fails", async () => {
            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const reloadSpy = jest.spyOn(languageBox, "_reloadWindow").mockImplementation(() => {});
            const saveError = new Error("LocalStorage save failed");
            mockActivity.saveLocally.mockRejectedValue(saveError);

            languageBox.reload();

            await Promise.resolve();
            await Promise.resolve();

            expect(mockActivity.saveLocally).toHaveBeenCalled();
            expect(reloadSpy).not.toHaveBeenCalled();
            expect(consoleSpy).toHaveBeenCalledWith(saveError);

            consoleSpy.mockRestore();
            reloadSpy.mockRestore();
        });
    });

    // ===== HIDE METHOD - BASIC TESTS =====
    describe("hide method", () => {
        it("should display 'already set' message when the selected language is the same", () => {
            localStorage.getItem.mockReturnValue("enUS");
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "enUS";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Music Blocks is already set to this language."
            );
        });

        it("should display the refresh message when a new language is selected", () => {
            localStorage.getItem.mockReturnValue("ja");
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "enUS";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                expect.stringContaining("Refresh your browser to change your language preference.")
            );
        });

        it("should display the correct message when hide is called for 'ja'", () => {
            localStorage.getItem.mockReturnValue("enUS");
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "ja";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                expect.stringContaining("言語を変えるには、ブラウザをこうしんしてください。")
            );
        });

        it("should display kana message when Japanese language is selected with kana preference", () => {
            localStorage.getItem.mockReturnValue("enUS");
            mockActivity.storage.kanaPreference = "kana";
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "ja";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                expect.stringContaining("げんごを かえるには、ブラウザを こうしんしてください。")
            );
        });

        it("should display kanji message when Japanese language is selected with kanji preference", () => {
            localStorage.getItem.mockReturnValue("enUS");
            mockActivity.storage.kanaPreference = "kanji";
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "ja-kanji";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                expect.stringContaining("言語を変えるには、ブラウザをこうしんしてください。")
            );
        });

        it("should handle when localStorage.getItem returns null", () => {
            localStorage.getItem.mockReturnValue(null);
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "enUS";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalled();
        });

        it("should handle French (fr) language correctly", () => {
            localStorage.getItem.mockReturnValue("enUS");
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "fr";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalled();
        });

        it("should handle German (de) language correctly", () => {
            localStorage.getItem.mockReturnValue("enUS");
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "de";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalled();
        });

        it("should call activity.textMsg exactly once per hide() call", () => {
            localStorage.getItem.mockReturnValue("enUS");
            mockActivity.textMsg.mockImplementation();

            languageBox._language = "enUS";
            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalledTimes(1);
        });

        it("should attach click listeners to language links when hide is called", () => {
            const mockLinks = [{ addEventListener: jest.fn() }, { addEventListener: jest.fn() }];
            document.querySelectorAll.mockReturnValue(mockLinks);

            languageBox.hide();

            mockLinks.forEach(link => {
                expect(link.addEventListener).toHaveBeenCalledWith("click", expect.any(Function));
            });
        });

        it("should query for language elements in the DOM", () => {
            const mockLinks = [{ addEventListener: jest.fn() }];
            document.querySelectorAll.mockReturnValue(mockLinks);

            languageBox.hide();

            expect(document.querySelectorAll).toHaveBeenCalled();
        });
    });

    // ===== LANGUAGE SELECTION TESTS =====
    describe("Language selection methods", () => {
        it("should set language to enUS and call hide when enUS_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.enUS_onclick();

            expect(languageBox._language).toBe("enUS");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to enUK and call hide when enUK_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.enUK_onclick();

            expect(languageBox._language).toBe("enUK");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to ko and call hide when ko_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ko_onclick();

            expect(languageBox._language).toBe("ko");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to ja, set kanji preference, and call hide when ja_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ja_onclick();

            expect(languageBox._language).toBe("ja-kanji");
            expect(mockActivity.storage.kanaPreference).toBe("kanji");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should reset kana cache when ja_onclick is called and _resetKanaCache exists on window", () => {
            window._resetKanaCache = jest.fn();
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ja_onclick();

            expect(window._resetKanaCache).toHaveBeenCalledTimes(1);
            delete window._resetKanaCache;
        });

        it("should set language to ja, set kana preference, and call hide when kana_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.kana_onclick();

            expect(languageBox._language).toBe("ja-kana");
            expect(mockActivity.storage.kanaPreference).toBe("kana");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should display the Hiragana refresh message when kana_onclick is called", () => {
            localStorage.getItem.mockReturnValue("ja");

            languageBox.kana_onclick();

            expect(mockActivity.storage.kanaPreference).toBe("kana");
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                expect.stringContaining("げんごを かえるには、ブラウザを こうしんしてください。")
            );
        });

        it("should reset kana cache when kana_onclick is called and _resetKanaCache exists on window", () => {
            window._resetKanaCache = jest.fn();
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.kana_onclick();

            expect(window._resetKanaCache).toHaveBeenCalledTimes(1);
            delete window._resetKanaCache;
        });

        it("should set language to es and call hide when es_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.es_onclick();

            expect(languageBox._language).toBe("es");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to pt and call hide when pt_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.pt_onclick();

            expect(languageBox._language).toBe("pt");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to zh_CN and call hide when zhCN_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.zhCN_onclick();

            expect(languageBox._language).toBe("zh_CN");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to th and call hide when th_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.th_onclick();

            expect(languageBox._language).toBe("th");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to hi and call hide when hi_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.hi_onclick();

            expect(languageBox._language).toBe("hi");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to ibo and call hide when ibo_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ibo_onclick();

            expect(languageBox._language).toBe("ibo");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to ar and call hide when ar_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ar_onclick();

            expect(languageBox._language).toBe("ar");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to he and call hide when he_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.he_onclick();

            expect(languageBox._language).toBe("he");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to te and call hide when te_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.te_onclick();

            expect(languageBox._language).toBe("te");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to ayc and call hide when ayc_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ayc_onclick();

            expect(languageBox._language).toBe("ayc");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to quz and call hide when quz_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.quz_onclick();

            expect(languageBox._language).toBe("quz");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to gug and call hide when gug_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.gug_onclick();

            expect(languageBox._language).toBe("gug");
            expect(hideSpy).toHaveBeenCalled();
        });

        it("should set language to ur and call hide when ur_onclick is called", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ur_onclick();

            expect(languageBox._language).toBe("ur");
            expect(hideSpy).toHaveBeenCalled();
        });
    });

    // ===== LANGUAGE PREFERENCE TESTS =====
    describe("Language preference updates", () => {
        it("should update storage.languagePreference when language changes", () => {
            jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.enUS_onclick();
            expect(mockActivity.storage.languagePreference).toBe("enUS");
        });

        it("should store kanji preference when ja_onclick is called", () => {
            jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ja_onclick();
            expect(mockActivity.storage.kanaPreference).toBe("kanji");
        });

        it("should store kana preference when kana_onclick is called", () => {
            jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.kana_onclick();
            expect(mockActivity.storage.kanaPreference).toBe("kana");
        });
    });

    // ===== JAPANESE VARIANT HANDLING =====
    describe("Japanese kana handling", () => {
        it("should switch between ja-kanji and ja-kana correctly", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.ja_onclick();
            expect(languageBox._language).toBe("ja-kanji");
            expect(mockActivity.storage.kanaPreference).toBe("kanji");

            languageBox.kana_onclick();
            expect(languageBox._language).toBe("ja-kana");
            expect(mockActivity.storage.kanaPreference).toBe("kana");
        });
    });

    // ===== SEQUENTIAL LANGUAGE CHANGES =====
    describe("Sequential language changes", () => {
        it("should update language correctly when changing multiple times", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.enUS_onclick();
            expect(languageBox._language).toBe("enUS");

            languageBox.ja_onclick();
            expect(languageBox._language).toBe("ja-kanji");

            languageBox.es_onclick();
            expect(languageBox._language).toBe("es");

            expect(hideSpy).toHaveBeenCalledTimes(3);
        });

        it("should handle switching from Spanish to Korean and back", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();

            languageBox.es_onclick();
            expect(languageBox._language).toBe("es");

            languageBox.ko_onclick();
            expect(languageBox._language).toBe("ko");

            languageBox.es_onclick();
            expect(languageBox._language).toBe("es");

            expect(hideSpy).toHaveBeenCalledTimes(3);
        });

        it("should not throw when localStorage.getItem throws SecurityError", () => {
            const getItemSpy = jest.spyOn(localStorage, "getItem").mockImplementation(() => {
                throw new DOMException("Access is denied", "SecurityError");
            });

            languageBox._language = "es";
            expect(() => languageBox.hide()).not.toThrow();
            expect(mockActivity.storage.languagePreference).toBe("es");
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "<a href='#' class='language-link'>Actualice su navegador para cambiar su preferencia de idioma.</a>"
            );

            getItemSpy.mockRestore();
        });

        it("should not throw when window.localStorage getter throws SecurityError", () => {
            const originalDescriptor = Object.getOwnPropertyDescriptor(global, "localStorage");
            Object.defineProperty(global, "localStorage", {
                configurable: true,
                get() {
                    throw new DOMException("Access is denied", "SecurityError");
                }
            });

            try {
                languageBox._language = "es";
                expect(() => languageBox.hide()).not.toThrow();
                expect(mockActivity.storage.languagePreference).toBe("es");
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "<a href='#' class='language-link'>Actualice su navegador para cambiar su preferencia de idioma.</a>"
                );
            } finally {
                if (originalDescriptor) {
                    Object.defineProperty(global, "localStorage", originalDescriptor);
                }
            }
        });

        it("should show storage error when both read and write throw SecurityError", () => {
            const getItemSpy = jest.spyOn(localStorage, "getItem").mockImplementation(() => {
                throw new DOMException("Access is denied", "SecurityError");
            });
            const originalStorage = mockActivity.storage;
            mockActivity.storage = Object.defineProperty({}, "languagePreference", {
                configurable: true,
                set() {
                    throw new DOMException("Access is denied", "SecurityError");
                }
            });

            try {
                languageBox._language = "es";
                expect(() => languageBox.hide()).not.toThrow();
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "Could not save language preference."
                );
                expect(mockActivity.textMsg).toHaveBeenCalledTimes(1);
            } finally {
                mockActivity.storage = originalStorage;
                getItemSpy.mockRestore();
            }
        });

        it("should show storage error when write throws after successful read", () => {
            const getItemSpy = jest.spyOn(localStorage, "getItem").mockReturnValue("en");
            const originalStorage = mockActivity.storage;
            mockActivity.storage = Object.defineProperty({}, "languagePreference", {
                configurable: true,
                set() {
                    throw new DOMException("Access is denied", "SecurityError");
                }
            });

            try {
                languageBox._language = "es";
                expect(() => languageBox.hide()).not.toThrow();
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "Could not save language preference."
                );
                expect(mockActivity.textMsg).toHaveBeenCalledTimes(1);
            } finally {
                mockActivity.storage = originalStorage;
                getItemSpy.mockRestore();
            }
        });

        it("should not throw when kanaPreference write throws SecurityError in ja_onclick and kana_onclick", () => {
            const hideSpy = jest.spyOn(languageBox, "hide").mockImplementation();
            const originalStorage = mockActivity.storage;
            mockActivity.storage = Object.defineProperty({}, "kanaPreference", {
                configurable: true,
                set() {
                    throw new DOMException("Access is denied", "SecurityError");
                }
            });

            try {
                expect(() => languageBox.ja_onclick()).not.toThrow();
                expect(languageBox._language).toBe("ja-kanji");
                expect(() => languageBox.kana_onclick()).not.toThrow();
                expect(languageBox._language).toBe("ja-kana");
                expect(hideSpy).toHaveBeenCalledTimes(2);
            } finally {
                mockActivity.storage = originalStorage;
                hideSpy.mockRestore();
            }
        });

        it("should show Hiragana message in hide() even when kanaPreference write throws", () => {
            const originalStorage = mockActivity.storage;
            mockActivity.storage = Object.defineProperty({}, "kanaPreference", {
                configurable: true,
                get() {
                    return "kanji";
                },
                set() {
                    throw new DOMException("Access is denied", "SecurityError");
                }
            });

            try {
                expect(() => languageBox.kana_onclick()).not.toThrow();
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "<a href='#' class='language-link'>げんごを かえるには、ブラウザを こうしんしてください。</a>"
                );
            } finally {
                mockActivity.storage = originalStorage;
            }
        });

        it("should show English message when switching from Hiragana to English", () => {
            languageBox.kana_onclick();
            mockActivity.textMsg.mockClear();

            languageBox.enUS_onclick();
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "<a href='#' class='language-link'>Refresh your browser to change your language preference.</a>"
            );
        });

        it("should report 'already set' when re-selecting Japanese Kanji after startup normalization", () => {
            localStorage.getItem.mockReturnValue("ja");
            mockActivity.storage.languagePreference = "ja";
            mockActivity.storage.kanaPreference = "kanji";

            languageBox.ja_onclick();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Music Blocks is already set to this language."
            );
            expect(localStorage.setItem).not.toHaveBeenCalled();
            expect(mockActivity.storage.languagePreference).toBe("ja");
        });

        it("should report 'already set' when re-selecting Japanese Kana after startup normalization", () => {
            localStorage.getItem.mockReturnValue("ja");
            mockActivity.storage.languagePreference = "ja";
            mockActivity.storage.kanaPreference = "kana";

            languageBox.kana_onclick();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Music Blocks is already set to this language."
            );
            expect(localStorage.setItem).not.toHaveBeenCalled();
            expect(mockActivity.storage.languagePreference).toBe("ja");
        });

        it("should still prompt to refresh when switching from Japanese Kanji to Japanese Kana", () => {
            localStorage.getItem.mockReturnValue("ja");
            mockActivity.storage.languagePreference = "ja";
            mockActivity.storage.kanaPreference = "kanji";

            languageBox.kana_onclick();

            expect(mockActivity.storage.languagePreference).toBe("ja-kana");
            expect(mockActivity.storage.kanaPreference).toBe("kana");
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "<a href='#' class='language-link'>げんごを かえるには、ブラウザを こうしんしてください。</a>"
            );
        });

        it("should still prompt to refresh when switching from Japanese Kana to Japanese Kanji", () => {
            localStorage.getItem.mockReturnValue("ja");
            mockActivity.storage.languagePreference = "ja";
            mockActivity.storage.kanaPreference = "kana";

            languageBox.ja_onclick();

            expect(mockActivity.storage.languagePreference).toBe("ja-kanji");
            expect(mockActivity.storage.kanaPreference).toBe("kanji");
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "<a href='#' class='language-link'>言語を変えるには、ブラウザをこうしんしてください。</a>"
            );
        });

        it("should not overwrite saved ja-kana with ja when re-selected before refresh", () => {
            localStorage.getItem.mockReturnValue("ja-kana");
            mockActivity.storage.languagePreference = "ja-kana";
            mockActivity.storage.kanaPreference = "kana";

            languageBox.kana_onclick();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Music Blocks is already set to this language."
            );
            expect(localStorage.setItem).not.toHaveBeenCalled();
            expect(languageBox._language).toBe("ja-kana");
        });

        it("should fall back to the default refresh message for language codes not in MSG", () => {
            localStorage.getItem.mockReturnValue("enUS");
            languageBox._language = "zh_TW";

            languageBox.hide();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "<a href='#' class='language-link'>Refresh your browser to change your language preference.</a>"
            );
        });

        it("should treat omitted kanaPreference as Kanji when languagePreference is 'ja'", () => {
            localStorage.getItem.mockReturnValue("ja");
            mockActivity.storage.languagePreference = "ja";
            delete mockActivity.storage.kanaPreference;

            languageBox.ja_onclick();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Music Blocks is already set to this language."
            );
            expect(localStorage.setItem).not.toHaveBeenCalled();
            expect(mockActivity.storage.languagePreference).toBe("ja");
            expect("kanaPreference" in mockActivity.storage).toBe(false);
        });

        it("should still request a refresh for Kana when languagePreference is 'ja' and kanaPreference is omitted", () => {
            localStorage.getItem.mockReturnValue("ja");
            mockActivity.storage.languagePreference = "ja";
            delete mockActivity.storage.kanaPreference;

            languageBox.kana_onclick();

            expect(mockActivity.storage.languagePreference).toBe("ja-kana");
            expect(mockActivity.storage.kanaPreference).toBe("kana");
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "<a href='#' class='language-link'>げんごを かえるには、ブラウザを こうしんしてください。</a>"
            );
        });

        it("should restore previous kanaPreference if saving languagePreference fails and allow retry", () => {
            localStorage.getItem.mockReturnValue("ja");
            const originalStorage = mockActivity.storage;
            let currentLanguage = "ja";
            let currentKana = "kanji";
            let failLanguageWrite = true;
            mockActivity.storage = {
                get languagePreference() {
                    return currentLanguage;
                },
                set languagePreference(val) {
                    if (failLanguageWrite) {
                        throw new DOMException("Quota exceeded", "QuotaExceededError");
                    }
                    currentLanguage = val;
                },
                get kanaPreference() {
                    return currentKana;
                },
                set kanaPreference(val) {
                    currentKana = val;
                }
            };

            try {
                languageBox.kana_onclick();
                expect(currentKana).toBe("kanji");
                expect(currentLanguage).toBe("ja");
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "Could not save language preference."
                );

                failLanguageWrite = false;
                mockActivity.textMsg.mockClear();

                languageBox.kana_onclick();
                expect(currentKana).toBe("kana");
                expect(currentLanguage).toBe("ja-kana");
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "<a href='#' class='language-link'>げんごを かえるには、ブラウザを こうしんしてください。</a>"
                );
            } finally {
                mockActivity.storage = originalStorage;
            }
        });

        it("should repair conflicting kanaPreference when ja-kana is already set", () => {
            localStorage.getItem.mockReturnValue("ja-kana");
            mockActivity.storage.languagePreference = "ja-kana";
            mockActivity.storage.kanaPreference = "kanji";
            window._resetKanaCache = jest.fn();

            try {
                languageBox.kana_onclick();

                expect(mockActivity.storage.kanaPreference).toBe("kana");
                expect(mockActivity.storage.languagePreference).toBe("ja-kana");
                expect(window._resetKanaCache).toHaveBeenCalledTimes(1);
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "Music Blocks is already set to this language."
                );
            } finally {
                delete window._resetKanaCache;
            }
        });

        it("should not write kanaPreference when ja-kana and kana already match", () => {
            localStorage.getItem.mockReturnValue("ja-kana");
            const originalStorage = mockActivity.storage;
            const kanaSetter = jest.fn();
            mockActivity.storage = {
                languagePreference: "ja-kana",
                get kanaPreference() {
                    return "kana";
                },
                set kanaPreference(val) {
                    kanaSetter(val);
                }
            };

            try {
                languageBox.kana_onclick();

                expect(kanaSetter).not.toHaveBeenCalled();
                expect(mockActivity.storage.languagePreference).toBe("ja-kana");
                expect(mockActivity.textMsg).toHaveBeenCalledWith(
                    "Music Blocks is already set to this language."
                );
            } finally {
                mockActivity.storage = originalStorage;
            }
        });
    });
});
