const fs = require("fs");

const jsonContent = fs.readFileSync("ast2blocks.json", "utf8");

const stringifyMinified = value => {
    if (Array.isArray(value)) {
        return `[${value.map(stringifyMinified).join(",\n")}]`;
    }
    if (value && typeof value === "object") {
        const entries = Object.entries(value).map(
            ([key, entry]) => `${JSON.stringify(key)}:${stringifyMinified(entry)}`
        );
        return `{${entries.join(",\n")}}`;
    }
    return JSON.stringify(value);
};

const minified = stringifyMinified(JSON.parse(jsonContent));

fs.writeFileSync("ast2blocks.min.json", minified);
fs.writeFileSync("ast2blocks.config.js", `window.ast2blocklist_config = ${minified};`);
