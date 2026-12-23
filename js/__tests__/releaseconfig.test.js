/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2026 Music Blocks Contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

const releaseconfig = require("../releaseconfig");
const releasePleaseConfig = require("../../release-please-config.json");

describe("releaseconfig globals", () => {
    describe("Query Parameter & Hostname Resolution (resolveIsMusicBlocks)", () => {
        test("resolves turtle query param to false (Turtle Blocks)", () => {
            const result = releaseconfig.resolveIsMusicBlocks({
                search: "?turtle",
                hostname: "localhost"
            });
            expect(result).toBe(false);
        });

        test("resolves music query param to true (Music Blocks)", () => {
            const result = releaseconfig.resolveIsMusicBlocks({
                search: "?music",
                hostname: "localhost"
            });
            expect(result).toBe(true);
        });

        test("detects Turtle Blocks when hostname contains 'turtle'", () => {
            const result = releaseconfig.resolveIsMusicBlocks({
                search: "",
                hostname: "turtle.sugarlabs.org"
            });
            expect(result).toBe(false);
        });

        test("detects Music Blocks when hostname contains 'music'", () => {
            const result = releaseconfig.resolveIsMusicBlocks({
                search: "",
                hostname: "musicblocks.sugarlabs.org"
            });
            expect(result).toBe(true);
        });

        test("defaults to Music Blocks for localhost or unrecognized hostnames", () => {
            const result = releaseconfig.resolveIsMusicBlocks({
                search: "",
                hostname: "localhost"
            });
            expect(result).toBe(true);
        });

        test("handles null or undefined location gracefully", () => {
            expect(releaseconfig.resolveIsMusicBlocks(null)).toBe(true);
            expect(releaseconfig.resolveIsMusicBlocks(undefined)).toBe(true);
        });

        // The module's own header comment documents the resolution order as
        // (1) query param, then (2) hostname, then (3) the build-time default.
        // A "music" hostname must therefore never override an explicit
        // "?turtle" query param.
        test("query parameter resolution takes precedence over hostname, per the documented order", () => {
            const result = releaseconfig.resolveIsMusicBlocks({
                search: "?turtle",
                hostname: "musicblocks.sugarlabs.org"
            });
            expect(result).toBe(false);
        });

        test("hostname matching is case-insensitive", () => {
            const result = releaseconfig.resolveIsMusicBlocks({
                search: "",
                hostname: "TURTLE.SUGARLABS.ORG"
            });
            expect(result).toBe(false);
        });

        // resolveIsMusicBlocks wraps location access in a try/catch whose
        // comment states it must "silently fallback to default if location
        // access throws" rather than let the exception propagate.
        test("silently falls back to the default when location access throws", () => {
            const throwingLoc = {
                get search() {
                    throw new Error("SecurityError: location access blocked");
                },
                hostname: "localhost"
            };

            expect(() => releaseconfig.resolveIsMusicBlocks(throwingLoc)).not.toThrow();
            expect(releaseconfig.resolveIsMusicBlocks(throwingLoc)).toBe(true);
        });
    });

    describe("Splash Screen Resolution & Localization", () => {
        test("returns Turtle inline SVG splash screen when in Turtle mode", () => {
            const splash = releaseconfig.getSplashScreenSrc(true);
            expect(splash).toContain("data:image/svg+xml;base64,");
        });

        test("returns default Music Blocks splash screen in Music mode", () => {
            const splash = releaseconfig.getSplashScreenSrc(false);
            expect(splash).toBe("images/logo.svg");
        });

        test("returns Japanese splash screen when language preference is 'ja'", () => {
            try {
                localStorage.languagePreference = "ja";
            } catch (e) {
                // Ignore storage errors in test environment
            }

            const splash = releaseconfig.getSplashScreenSrc(false);
            expect(splash).toBe("images/mb_logo_ja.svg");

            try {
                delete localStorage.languagePreference;
            } catch (e) {
                // Ignore storage cleanup errors in test environment
            }
        });
    });

    describe("Exported Constants & Globals", () => {
        test("defines window release flags upon module loading", () => {
            expect(window._THIS_IS_MUSIC_BLOCKS_).toBeDefined();
            expect(window._THIS_IS_TURTLE_BLOCKS_).toBeDefined();
            expect(window.THIS_IS_MUSIC_BLOCKS).toBeDefined();
            expect(window.THIS_IS_TURTLE_BLOCKS).toBeDefined();
        });

        test("exports tab title and loading texts", () => {
            expect(typeof releaseconfig.RELEASE_TAB_TITLE).toBe("string");
            expect(Array.isArray(releaseconfig.LOADING_TEXTS)).toBe(true);
            expect(releaseconfig.LOADING_TEXTS.length).toBeGreaterThan(0);
        });
    });

    describe("Release notes policy", () => {
        test("uses GitHub-generated notes and only lists user-facing feature PRs", () => {
            const visibleSections = releasePleaseConfig.packages["."]["changelog-sections"]
                .filter(section => !section.hidden)
                .map(section => section.type);

            expect(releasePleaseConfig.packages["."]["changelog-type"]).toBe("github");
            expect(visibleSections).toEqual(["feat"]);
        });

        // release-please gives the root package the component "musicblocks"
        // (from package-name). With separate-pull-requests off, the release
        // branch has no component, so when the release PR is merged
        // release-please reports "PR component: undefined does not match
        // configured component: musicblocks" and creates no tag or release.
        test("names the release branch after the package so merging it creates the release", () => {
            const rootPackage = releasePleaseConfig.packages["."];

            expect(rootPackage["package-name"]).toBe("musicblocks");
            expect(releasePleaseConfig["separate-pull-requests"]).toBe(true);
        });
    });
});
