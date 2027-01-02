/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2014-2026 Walter Bender
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Migration Plan:
 * This module is part of a multi-stage refactor to extract pure logic from utils.js.
 * 1. PR 1 (This PR): Introduce utils-logic.js with extracted pure functions.
 * 2. PR 2: Update utils.js to delegate to utils-logic.js and remove redundant code.
 * 3. PR 3: Update browser bootstrap sequence to ensure utils-logic is loaded early.
 */

/* exported
   deepClone, fileBasename, fileExt, hex2rgb, hexToRGB, isSafeUrl, isUnsafeObjectKey, last,
   mixedNumber, nearestBeat, oneHundredToFraction, rationalSum, rgbToHex,
   safeSVG, safeJSONParse, toFixed2, toTitleCase, unescapeHTML, escapeHTML,
   rationalToFraction, GCD, LCD, toFraction, isInt, resolveObject, clampNumber, isValidHex,
   safeNumber, resolveFiniteNumber, toArray, formatSeconds
*/

/**
 * Parses a JSON string with a fallback value.
 * NOTE: This is an environment-aware helper that may log warnings to the console.
 */
var safeJSONParse = (data, fallback = null) => {
    if (typeof data !== "string" || !data) return fallback;
    try {
        return JSON.parse(data);
    } catch (e) {
        if (typeof console !== "undefined") {
            console.warn("Failed to safely parse JSON:", e);
        }
        return fallback;
    }
};

/**
 * Returns the last element of an array.
 */
var last = myList => {
    if (Array.isArray(myList) && myList.length > 0) {
        return myList[myList.length - 1];
    }
    return null;
};

/**
 * Creates a deep clone of an object or array.
 */
var deepClone = obj => {
    if (obj === null || typeof obj !== "object") return obj;
    if (Array.isArray(obj)) return obj.map(item => deepClone(item));
    const cloned = {};
    for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key) && !isUnsafeObjectKey(key)) {
            cloned[key] = deepClone(obj[key]);
        }
    }
    return cloned;
};

/**
 * Extracts the file extension from a filename or URL.
 */
var fileExt = file => {
    if (typeof file !== "string") {
        return "";
    }

    const parts = file.split(".");
    if (parts.length === 1 || (parts[0] === "" && parts.length === 2)) {
        return "";
    }

    return parts.pop().toLowerCase();
};

/**
 * Extracts the base name (filename without extension) from a filename or URL.
 */
var fileBasename = file => {
    if (typeof file !== "string") {
        return "";
    }

    const parts = file.split(".");
    if (parts.length === 1) {
        return parts[0];
    } else if (parts[0] === "" && parts.length === 2) {
        return file;
    } else {
        parts.pop(); // throw away suffix
        return parts.join(".");
    }
};

/**
 * Converts a string to Title Case.
 */
var toTitleCase = str => {
    if (typeof str !== "string") return undefined;
    if (str.length === 0) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
};

/**
 * Escapes special characters in a string for use in HTML.
 */
var escapeHTML = str => {
    const escapeMap = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    };
    return String(str).replace(/[&<>"']/g, char => escapeMap[char]);
};

/**
 * Unescapes HTML entities in a string.
 */
var unescapeHTML = str => {
    const unescapeMap = {
        "&amp;": "&",
        "&lt;": "<",
        "&gt;": ">",
        "&quot;": '"',
        "&#039;": "'",
        // Project files downloaded from the Planet write ' as &#39;.
        "&#39;": "'"
    };
    return String(str).replace(/&amp;|&lt;|&gt;|&quot;|&#039;|&#39;/g, match => unescapeMap[match]);
};

/**
 * Checks if a URL is considered safe.
 * Decodes HTML entities and handles common bypass attempts.
 */
var isSafeUrl = urlString => {
    if (!urlString || typeof urlString !== "string") return false;

    try {
        // Step 1: Normalize and trim
        let decodedUrl = urlString.trim();

        // Step 2: Decode HTML entities if in a browser environment
        // This catches bypasses like &#106;avascript:
        if (typeof document !== "undefined" && typeof DOMParser !== "undefined") {
            const parser = new DOMParser();
            const doc = parser.parseFromString(decodedUrl, "text/html");
            decodedUrl = (doc.body.textContent || "").trim();
        } else {
            // Basic fallback for non-browser environments (like Jest without full DOM)
            // if unescapeHTML is available in the same scope
            if (typeof unescapeHTML === "function") {
                decodedUrl = unescapeHTML(decodedUrl).trim();
            }
        }

        // Step 3: Remove non-printable characters and whitespace that might be used for bypasses
        // e.g., "java\tscript:"
        // eslint-disable-next-line no-control-regex
        decodedUrl = decodedUrl.replace(/[\u0000-\u0020\u007F]/g, "");

        // Step 4: Parse the URL
        // We do NOT use a base URL here to ensure we only allow absolute URLs.
        // Relative URLs will throw and return false, which is the safer default.
        const parsed = new URL(decodedUrl);

        // Step 5: Allow only specific safe protocols
        const safeProtocols = ["http:", "https:"];
        return safeProtocols.includes(parsed.protocol);
    } catch (e) {
        return false;
    }
};

/**
 * Escapes characters in a string to make it safe for use in an SVG.
 */
var safeSVG = text => {
    if (typeof text !== "string") return text;
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
};

/**
 * Reserved property names that must never be used as keys when copying
 * externally-supplied data onto a plain object. Assigning to these keys
 * via bracket notation can reach Object.prototype (prototype pollution)
 * or overwrite the target's own constructor reference.
 */
var RESERVED_OBJECT_KEYS = ["__proto__", "constructor", "prototype"];

/**
 * Checks whether a key is unsafe to assign onto a plain object.
 */
var isUnsafeObjectKey = key =>
    key !== null && key !== undefined && RESERVED_OBJECT_KEYS.includes(String(key));

/**
 * Formats a number to at most two decimal places.
 * NOTE: This function removes trailing zeros (e.g., 3.10 becomes 3.1).
 */
var toFixed2 = n => {
    if (typeof n !== "number") return n;
    // Integers are shown as they are. Everything else is rounded, including values
    // whose toString() has no "." because it is in exponent form: a turtle at x = 0
    // after a quarter turn holds 6.1e-15, which used to be shown as "6.123...e-15".
    if (Number.isInteger(n)) return n.toString();
    const s = n.toFixed(2).replace(/\.?0+$/, "");
    // A small negative value rounds to "-0.00", which should read as 0.
    return s === "-0" ? "0" : s;
};

/**
 * Calculates the greatest common divisor (GCD) of two numbers.
 */
function GCD(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
        const n = b;
        b = a % b;
        a = n;
    }
    return a;
}

/**
 * Calculates the least common denominator (LCD) of two numbers.
 */
var LCD = (a, b) => {
    // Only 0 and 0 make GCD 0 and then divide by zero. Other invalid inputs
    // keep the previous NaN result, in either argument order.
    if (a === 0 && b === 0) {
        return 0;
    }
    return Math.abs((a * b) / GCD(a, b));
};

/**
 * Convert a floating-point number to its approximate fractional representation.
 * @function
 * @param {number} d - The floating-point number.
 * @returns {Array} An array containing the numerator and denominator of the fraction.
 */
var toFraction = d => {
    // Convert float to its approximate fractional representation.
    if (d === 0) return [0, 2];
    if (isNaN(d) || !isFinite(d)) return [0, 1];

    const sign = Math.sign(d);
    const tolerance = 1e-7;
    const maxDenominator = 20000;

    let h0 = 0;
    let h1 = 1;
    let k0 = 1;
    let k1 = 0;
    let b = Math.abs(d);

    let iterations = 0;
    const maxIterations = 50;

    while (iterations++ < maxIterations) {
        const a = Math.floor(b);
        const h2 = a * h1 + h0;
        const k2 = a * k1 + k0;

        if (k2 > maxDenominator) {
            break;
        }

        h0 = h1;
        h1 = h2;
        k0 = k1;
        k1 = k2;

        const diff = b - a;
        if (Math.abs(Math.abs(d) - h1 / k1) <= tolerance || Math.abs(diff) < 1e-12) {
            break;
        }

        b = 1 / diff;
    }

    if (h1 === 0 || k1 === 0) {
        h1 = 1;
        k1 = maxDenominator;
    }

    return [sign * h1, k1];
};

/**
 * Check if a value is an integer.
 * @function
 * @param {*} value - The value to check.
 * @returns {boolean} True if the value is an integer, false otherwise.
 */
var isInt = value => {
    return !isNaN(parseFloat(value)) && Number.isInteger(Number(value));
};

/**
 * Convert float to its approximate fractional representation.
 *
 * Returns a reduced [numerator, denominator] pair with a positive denominator.
 * Uses continued fraction expansion to converge in logarithmic steps rather than
 * linear brute-force stepping.
 */
function rationalToFraction(d) {
    if (d === 0 || isNaN(d) || !isFinite(d)) {
        return [0, 1];
    }

    const sign = Math.sign(d);
    d = Math.abs(d);

    const tolerance = 1e-7;
    const maxDenominator = 20000;

    let h0 = 0;
    let h1 = 1;
    let k0 = 1;
    let k1 = 0;
    let b = d;

    let iterations = 0;
    const maxIterations = 50;

    while (iterations++ < maxIterations) {
        const a = Math.floor(b);
        const h2 = a * h1 + h0;
        const k2 = a * k1 + k0;

        if (k2 > maxDenominator) {
            break;
        }

        h0 = h1;
        h1 = h2;
        k0 = k1;
        k1 = k2;

        const diff = b - a;
        if (Math.abs(d - h1 / k1) <= tolerance || Math.abs(diff) < 1e-12) {
            break;
        }

        b = 1 / diff;
    }

    if (k1 === 0 || h1 === 0) {
        h1 = 1;
        k1 = maxDenominator;
    }

    // Reduce the result so it comes back in standard musical subdivision form.
    const divisor = GCD(h1, k1);
    const top = h1 / divisor;
    const bot = k1 / divisor;

    return [sign * top, bot];
}

/**
 * Converts a number to a mixed fraction string.
 *
 * The whole and fractional parts are taken from the magnitude and the sign is
 * carried on the front, so -1.5 reads as "-1 1/2". Working straight off the
 * signed value instead would floor -1.5 to -2 and render "-2 1/2", which reads
 * as -2.5.
 */
var mixedNumber = d => {
    if (typeof d !== "number") {
        return d;
    }

    if (!Number.isFinite(d)) {
        return String(d);
    }

    const sign = d < 0 ? "-" : "";
    const magnitude = Math.abs(d);
    const floor = Math.floor(magnitude);

    if (magnitude > floor) {
        const obj = rationalToFraction(magnitude - floor);
        if (floor === 0) {
            return sign + obj[0] + "/" + obj[1];
        } else {
            if (obj[0] === 1 && obj[1] === 1) {
                return sign + (floor + 1).toString();
            } else {
                if (obj[1] > 99) {
                    return sign + magnitude.toFixed(2);
                } else {
                    return sign + floor + " " + obj[0] + "/" + obj[1];
                }
            }
        }
    } else if (floor === magnitude) {
        return sign + magnitude.toString() + "/1";
    }
};

/**
 * Adds two rational numbers [numerator, denominator].
 * NOTE: The result is NOT normalized/simplified (e.g., [1,2] + [1,2] returns [2,2]).
 * This preserves original musical division context where explicit denominators matter.
 */
var rationalSum = (a, b) => {
    // Rejects non-array, wrong-length, or non-number inputs.
    // A zero numerator ([0, n]) is valid and passes through — only the
    // denominator (index 1) must be non-zero.
    if (
        !Array.isArray(a) ||
        a.length < 2 ||
        !Array.isArray(b) ||
        b.length < 2 ||
        !Number.isFinite(a[0]) ||
        !Number.isFinite(a[1]) ||
        !Number.isFinite(b[0]) ||
        !Number.isFinite(b[1])
    ) {
        if (typeof console !== "undefined") {
            console.warn("Invalid input passed to rationalSum:", a, b);
        }
        return [[0, 1], _("Invalid input passed to rational sum")];
    }

    if (a[1] === 0 || b[1] === 0) {
        if (typeof console !== "undefined") {
            console.error("rationalSum: zero denominator — corrupted rhythm state", { a, b });
        }
        return [[0, 1], _("Note calculation failed: zero denominator")];
    }

    let obja0, objb0, obja1, objb1;
    if (Math.floor(a[0]) !== a[0]) {
        obja0 = rationalToFraction(a[0]);
    } else {
        obja0 = [a[0], 1];
    }

    if (Math.floor(b[0]) !== b[0]) {
        objb0 = rationalToFraction(b[0]);
    } else {
        objb0 = [b[0], 1];
    }

    if (Math.floor(a[1]) !== a[1]) {
        obja1 = rationalToFraction(a[1]);
    } else {
        obja1 = [a[1], 1];
    }

    if (Math.floor(b[1]) !== b[1]) {
        objb1 = rationalToFraction(b[1]);
    } else {
        objb1 = [b[1], 1];
    }
    const a0 = obja0[0] * obja1[1];
    const a1 = obja0[1] * obja1[0];
    const b0 = objb0[0] * objb1[1];
    const b1 = objb0[1] * objb1[0];

    const lcd = LCD(a1, b1);
    return [[(a0 * lcd) / a1 + (b0 * lcd) / b1, lcd], null];
};

/**
 * Finds the nearest beat for a given fraction.
 */
var nearestBeat = (d, b) => {
    if (typeof b !== "number" || b <= 0 || !Number.isFinite(b) || !Number.isFinite(d)) {
        return [0, typeof b === "number" && Number.isFinite(b) && b > 0 ? b : 0];
    }
    const dd = d / 100;
    const step = 1 / b;
    // A beat count around 1e12 makes this loop run for minutes. The same
    // count is how many steps fit after the opening half-beat.
    if (!(step > 0) || dd / step > 1e6) {
        // Compare the fractional part with 1/2 instead of subtracting 0.5,
        // which rounds an odd integer down once it is past 2^52.
        const product = dd * b;
        if (!Number.isFinite(product) || product <= 0.5) {
            return [0, b];
        }
        const whole = Math.floor(product);
        const fraction = product - whole;
        const count = fraction > 0.5 ? whole + 1 : whole;
        return [count, b];
    }
    let sum = step / 2;
    let count = 0;
    while (dd > sum) {
        sum += step;
        count += 1;
    }
    return [count, b];
};

/**
 * Converts a value (0-100) to a musical fraction representation.
 */
var oneHundredToFraction = d => {
    // Generate some simple fractions based on a scale of 1-100

    if (d < 1) {
        return [1, 64];
    } else if (d > 99) {
        return [1, 1];
    }

    switch (Math.floor(d)) {
        case 1:
            return [1, 64];
        case 2:
            return [1, 48];
        case 3:
        case 4:
        case 5:
            return [1, 32];
        case 6:
        case 7:
        case 8:
            return [1, 16];
        case 9:
        case 10:
        case 11:
            return [1, 12];
        case 12:
        case 13:
        case 14:
            return [1, 8];
        case 15:
        case 16:
        case 17:
            return [1, 6];
        case 18:
        case 19:
            return [3, 16];
        case 20:
        case 21:
        case 22:
            return [1, 5];
        case 23:
        case 24:
        case 25:
        case 26:
        case 27:
        case 28:
        case 29:
            return [1, 4];
        case 30:
        case 31:
            return [5, 16];
        case 32:
        case 33:
        case 34:
        case 35:
            return [1, 3];
        case 36:
        case 37:
        case 38:
        case 39:
            return [3, 8];
        case 40:
        case 41:
            return [2, 5];
        case 42:
        case 43:
        case 44:
            return [7, 16];
        case 45:
        case 46:
        case 47:
            return [15, 32];
        case 48:
        case 49:
        case 50:
        case 51:
        case 52:
            return [1, 2];
        case 53:
        case 54:
            return [17, 32];
        case 55:
        case 56:
        case 57:
        case 58:
            return [9, 16];
        case 59:
        case 60:
        case 61:
            return [3, 5];
        case 62:
        case 63:
        case 64:
        case 65:
            return [5, 8];
        case 66:
        case 67:
            return [2, 3];
        case 68:
        case 69:
        case 70:
            return [11, 16];
        case 71:
        case 72:
        case 73:
        case 74:
            return [23, 32];
        case 75:
        case 76:
        case 77:
        case 78:
        case 79:
        case 80:
            return [3, 4];
        case 81:
        case 82:
            return [13, 16];
        case 83:
        case 84:
        case 85:
        case 86:
            return [5, 6];
        case 87:
        case 88:
        case 89:
        case 90:
            return [7, 8];
        case 91:
        case 92:
            return [11, 12];
        case 93:
        case 94:
        case 95:
            return [15, 16];
        case 96:
        case 97:
        case 98:
            return [31, 32];
        case 99:
            return [63, 64];
        default:
            return [d, 100];
    }
};

/**
 * Clamps a numeric value between a minimum and maximum bound with fallback handling.
 * @param {number} val - Value to clamp
 * @param {number} min - Minimum allowed bound
 * @param {number} max - Maximum allowed bound
 * @param {number} [fallback=min] - Fallback value if val is non-numeric or NaN
 * @returns {number} The clamped numeric value
 */
var clampNumber = (val, min, max, fallback = min) => {
    if (typeof val !== "number" || Number.isNaN(val)) {
        return fallback;
    }
    const lower = Math.min(min, max);
    const upper = Math.max(min, max);
    return Math.min(Math.max(val, lower), upper);
};

/**
 * Safely parses a value into a finite number with a fallback value.
 * @param {*} val - Value to parse into a number
 * @param {number} [fallback=0] - Fallback numeric value if val is not finite or is NaN
 * @returns {number} The parsed finite number or fallback value
 */
var safeNumber = (val, fallback = 0) => {
    if (typeof val === "number" && Number.isFinite(val)) {
        return val;
    }
    if (typeof val === "string" && val.trim() !== "") {
        const parsed = Number(val);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
    }
    return typeof fallback === "number" && Number.isFinite(fallback) ? fallback : 0;
};

/**
 * Validates that a value is a finite number and falls back when invalid.
 * Does not coerce strings or booleans; callers may inspect the rejection
 * reason via the optional `onError` callback.
 * @param {*} value - Value to validate as a finite number
 * @param {number} [fallback=0] - Fallback numeric value returned on invalid input
 * @param {object} [options={}] - Validation options
 * @param {boolean} [options.positiveOnly=false] - Reject finite values <= 0
 * @param {Function} [options.onError] - Callback receiving rejection reason:
 *   "no-input", "not-number", "non-finite", or "non-positive"
 * @returns {number} The validated finite number or fallback
 */
var resolveFiniteNumber = (value, fallback = 0, options = {}) => {
    const { positiveOnly = false, onError } = options || {};
    let reason = null;
    if (value === null || value === undefined) {
        reason = "no-input";
    } else if (typeof value !== "number") {
        reason = "not-number";
    } else if (!Number.isFinite(value)) {
        reason = "non-finite";
    } else if (positiveOnly && value <= 0) {
        reason = "non-positive";
    }
    if (reason !== null) {
        if (typeof onError === "function") {
            onError(reason);
        }
        return fallback;
    }
    return value;
};

/**
 * Safely converts a single value, array, or nullish input into an array.
 * @param {*} val - Value to convert
 * @returns {Array} An array containing the value, the original array if already an array, or an empty array for null/undefined
 */
var toArray = val => {
    if (val === null || val === undefined) return [];
    if (Array.isArray(val)) return val;
    return [val];
};

/**
 * Formats a duration in seconds into a standardized digital time display string (MM:SS or HH:MM:SS).
 * @param {number|string} seconds - Duration in seconds
 * @returns {string} Formatted duration string e.g. "02:05" or "01:01:05", defaulting to "00:00" for invalid inputs
 */
var formatSeconds = seconds => {
    if (typeof seconds !== "number" && typeof seconds !== "string") return "00:00";
    const num = Number(seconds);
    if (!Number.isFinite(num) || num < 0) return "00:00";

    const totalSecs = Math.floor(num);
    const hours = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const pad = n => String(n).padStart(2, "0");

    if (hours > 0) {
        return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
};

/**
 * Converts RGB values to a hexadecimal color code.
 */
var rgbToHex = (r, g, b) => {
    const toByte = val => Math.round(clampNumber(val, 0, 255, 0));
    const safeR = toByte(r);
    const safeG = toByte(g);
    const safeB = toByte(b);
    return "#" + ((1 << 24) + (safeR << 16) + (safeG << 8) + safeB).toString(16).slice(1);
};

/**
 * Converts a hexadecimal color code to RGB values.
 */
var hexToRGB = hex => {
    if (typeof hex !== "string") return null;
    const cleanHex = hex.trim();
    const fullResult = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(cleanHex);
    if (fullResult) {
        return {
            r: parseInt(fullResult[1], 16),
            g: parseInt(fullResult[2], 16),
            b: parseInt(fullResult[3], 16)
        };
    }
    const shortResult = /^#?([a-f\d])([a-f\d])([a-f\d])$/i.exec(cleanHex);
    if (shortResult) {
        return {
            r: parseInt(shortResult[1] + shortResult[1], 16),
            g: parseInt(shortResult[2] + shortResult[2], 16),
            b: parseInt(shortResult[3] + shortResult[3], 16)
        };
    }
    return null;
};

/**
 * Converts a hexadecimal color code to RGBA format.
 * Supports both 3-digit shorthand (#rgb) and 6-digit (#rrggbb) formats with an optional alpha parameter.
 * @param {string} hex - Hex color code (3-digit or 6-digit, with or without #)
 * @param {number} [alpha=1] - Alpha transparency value (0 to 1)
 * @returns {string} RGBA formatted string e.g. "rgba(255,0,0,1)"
 */
var hex2rgb = (hex, alpha = 1) => {
    if (typeof hex !== "string") return "rgba(0,0,0,1)";
    const rgb = hexToRGB(hex);
    if (!rgb) return "rgba(0,0,0,1)";
    const safeAlpha = clampNumber(
        typeof alpha === "number" && !Number.isNaN(alpha) ? alpha : 1,
        0,
        1
    );
    return `rgba(${rgb.r},${rgb.g},${rgb.b},${safeAlpha})`;
};

/**
 * Validates whether a given string is a valid 3-digit (#rgb) or 6-digit (#rrggbb) hexadecimal color code.
 * @param {string} hex - Hex color string to validate
 * @returns {boolean} True if string is a valid hex color code, false otherwise
 */
var isValidHex = hex => {
    if (typeof hex !== "string") return false;
    const cleanHex = hex.trim();
    return /^#?([a-f\d]{3}|[a-f\d]{6})$/i.test(cleanHex);
};

/**
 * Environment-dependent helpers
 */

/**
 * Resolves a dot-notation string path globally.
 * NOTE: This depends on window/global context.
 */
var resolveObject = path => {
    if (!path || typeof path !== "string") return undefined;

    const globalObj = typeof window !== "undefined" ? window : global;

    try {
        const result = path.split(".").reduce((obj, prop) => {
            if (obj === null || obj === undefined) {
                return undefined;
            }
            return obj[prop];
        }, globalObj);

        return result;
    } catch (e) {
        if (typeof console !== "undefined") {
            console.warn("Failed to resolve object path: " + path, e);
        }
        return undefined;
    }
};

/**
 * Module/Global Export logic
 */
var UtilsLogic = {
    safeJSONParse,
    last,
    deepClone,
    fileExt,
    fileBasename,
    toTitleCase,
    escapeHTML,
    unescapeHTML,
    isSafeUrl,
    safeSVG,
    isUnsafeObjectKey,
    toFixed2,
    rationalToFraction,
    GCD,
    LCD,
    toFraction,
    isInt,
    mixedNumber,
    rationalSum,
    nearestBeat,
    oneHundredToFraction,
    rgbToHex,
    hexToRGB,
    hex2rgb,
    resolveObject,
    clampNumber,
    isValidHex,
    safeNumber,
    resolveFiniteNumber,
    toArray,
    formatSeconds
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = UtilsLogic;
}

if (typeof window !== "undefined") {
    window.UtilsLogic = UtilsLogic;
    Object.assign(window, UtilsLogic);
}
