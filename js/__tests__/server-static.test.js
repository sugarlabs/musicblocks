/**
 * @license
 * MusicBlocks
 * Copyright (C) 2026 Sugar Labs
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
 *
 * @jest-environment node
 */

const fs = require("fs");
const http = require("http");
const path = require("path");

const app = require(path.resolve(__dirname, "../../index.js"));

const request = (port, urlPath) =>
    new Promise((resolve, reject) => {
        const req = http.get({ host: "127.0.0.1", port, path: urlPath, agent: false }, res => {
            let body = "";
            res.on("data", chunk => (body += chunk));
            res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
        });
        req.on("error", reject);
    });

describe("static file access", () => {
    let server;
    let port;

    beforeAll(done => {
        // Port 0 = OS-assigned free port. Loopback only.
        server = app.listen(0, "127.0.0.1", () => {
            port = server.address().port;
            done();
        });
    });

    afterAll(done => {
        server.close(done);
    });

    it.each(["/nodemon.json", "/NODEMON.JSON", "/nodemon.json?cache=1"])(
        "blocks requests for %s",
        async urlPath => {
            const res = await request(port, urlPath);
            expect(res.status).toBe(403);
            expect(res.body).toBe("Forbidden");
        }
    );

    it("continues to serve the application HTML", async () => {
        const res = await request(port, "/index.html");
        expect(res.status).toBe(200);
        expect(res.headers["content-type"]).toMatch(/text\/html/);
    });

    it("serves allowlisted files under /.well-known/", async () => {
        const res = await request(port, "/.well-known/funding-manifest-urls");
        expect(res.status).toBe(200);
        expect(res.body.length).toBeGreaterThan(0);
    });

    it.each(["/.git/config", "/.well-known/../package.json"])(
        "continues to block sensitive path %s",
        async urlPath => {
            const res = await request(port, urlPath);
            expect(res.status).toBe(403);
            expect(res.body).toBe("Forbidden");
        }
    );

    it("still denies dotfiles inside /.well-known/", async () => {
        const secretPath = path.resolve(__dirname, "../../.well-known/.secret");
        fs.writeFileSync(secretPath, "do-not-serve");
        try {
            const res = await request(port, "/.well-known/.secret");
            // express.static defaults to fallthrough: true, so dotfiles: "deny"
            // falls through to Express's 404 handler instead of sending 403.
            expect(res.status).toBe(404);
            expect(res.body).not.toContain("do-not-serve");
        } finally {
            fs.rmSync(secretPath, { force: true });
        }
    });
});
