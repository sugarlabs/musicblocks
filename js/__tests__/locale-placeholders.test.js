/**
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Sugar Labs
 */

/*
 * Translated strings are filled in with .replace(/%s/g, ...), so a
 * translation that drops or mangles a %s or %d placeholder (for example
 * "% s") silently loses the value it should show.
 */

const fs = require("fs");
const path = require("path");

const LOCALES_DIR = path.join(__dirname, "..", "..", "locales");
const PLACEHOLDER = /%(?:\d+\$)?[sd]/g;

const placeholders = text => (text.match(PLACEHOLDER) || []).sort();

describe("locale placeholders", () => {
    const files = fs.readdirSync(LOCALES_DIR).filter(name => name.endsWith(".json"));

    it.each(files)("%s keeps every %%s and %%d placeholder", file => {
        const translations = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), "utf8"));
        const mismatches = Object.entries(translations)
            .filter(([, value]) => typeof value === "string" && value.trim() !== "")
            .filter(([key, value]) => placeholders(key).join() !== placeholders(value).join())
            .map(([key, value]) => `${key} -> ${value}`);

        expect(mismatches).toEqual([]);
    });
});
