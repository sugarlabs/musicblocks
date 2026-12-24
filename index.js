const express = require("express");
const compression = require("compression");
const path = require("path");
const pkg = require("./package.json");

const app = express();

// Detect environment (default to development for safety)
const isDev = process.env.NODE_ENV !== "production";

// runtime environment for browser
app.get("/env.js", (req, res) => {
    res.type("application/javascript");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    res.send(
        `window.MB_ENV=${JSON.stringify(process.env.NODE_ENV || "development")};` +
            `window.MB_IS_DEV=${JSON.stringify(isDev)};` +
            `window.MB_PLANET_API_KEY = ${JSON.stringify(process.env.MB_PLANET_API_KEY || "3f2d3a4c-c7a4-4c3c-892e-ac43784f7381")};` +
            `window.MB_PROJECT_API_KEY = ${JSON.stringify(process.env.MB_PROJECT_API_KEY || "3tgTzMXbbw6xEKX7")};` +
            `window.MB_GIT_BACKEND_URL = ${JSON.stringify(process.env.MB_GIT_BACKEND_URL || "https://git-planet.sugarlabs.org")};`
    );
});

app.get("/healthz", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
        status: "ok",
        version: pkg.version,
        env: process.env.NODE_ENV || "development",
        uptime: process.uptime()
    });
});

// Enable compression for all responses
app.use(
    compression({
        level: 9,
        threshold: 0
    })
);

// --- Security: Block access to sensitive project files ---
// express.static(__dirname) serves the entire project root, which exposes
// server config, dependency info, and build files. This middleware intercepts
// requests for known-sensitive files and returns 403 before they reach
// the static file handler.
const SENSITIVE_PATTERNS = [
    /^\/package\.json$/i,
    /^\/package-lock\.json$/i,
    /^\/nodemon\.json$/i,
    /^\/index\.js$/i,
    /^\/dockerfile$/i,
    /^\/jest\.config\.js$/i,
    /^\/eslint\.config\.mjs$/i,
    /^\/cypress\.config\.js$/i,
    /^\/gulpfile\.(js|mjs)$/i,
    /^\/setup\.py$/i,
    /^\/convert_po_to_json\.py$/i,
    /^\/\.github\//i,
    /^\/node_modules\//i,
    /^\/cypress\//i,
    /^\/scripts\//i
];

app.use((req, res, next) => {
    if (SENSITIVE_PATTERNS.some(pattern => pattern.test(req.path))) {
        return res.status(403).send("Forbidden");
    }
    next();
});

// Environment-aware static file serving
app.use(
    express.static(path.join(__dirname), {
        // Disable caching in development, enable in production
        maxAge: isDev ? 0 : "1h",
        etag: isDev ? false : true,
        lastModified: isDev ? false : true,

        // Block all dotfiles (.git, .npmrc, .editorconfig, etc.)
        // Express defaults to "ignore" which is unsafe.
        dotfiles: "deny",

        // Set explicit no-cache headers in development
        setHeaders: (res, filePath) => {
            if (isDev) {
                res.setHeader(
                    "Cache-Control",
                    "no-store, no-cache, must-revalidate, proxy-revalidate"
                );
                res.setHeader("Pragma", "no-cache");
                res.setHeader("Expires", "0");
                res.setHeader("Surrogate-Control", "no-store");
            }
        }
    })
);

const HOST = process.env.HOST || "127.0.0.1";
const PORT = process.env.PORT || 3000;
let server;
let serverInfo = null;
let startPromise = null;
let cancelPendingStart = null;
let shuttingDown = false;

function formatServerUrl(host, port) {
    const connectHost = host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
    const formattedHost = connectHost.includes(":") ? `[${connectHost}]` : connectHost;
    return `http://${formattedHost}:${port}/`;
}

function startServer(port = PORT, host = HOST) {
    if (server && server.listening && serverInfo) {
        return Promise.resolve(serverInfo);
    }

    if (startPromise) {
        return startPromise;
    }

    let settled = false;
    let instance;
    const promise = new Promise((resolve, reject) => {
        const failStart = err => {
            if (settled) return;
            settled = true;
            if (server === instance) {
                server = null;
                serverInfo = null;
            }
            if (startPromise === promise) {
                startPromise = null;
                cancelPendingStart = null;
            }
            reject(err);
        };

        cancelPendingStart = () => failStart(new Error("Server stopped before startup completed"));

        instance = app.listen(port, host, err => {
            if (err) {
                failStart(err);
                return;
            }
            if (settled) return;
            settled = true;
            instance.removeListener("error", failStart);
            const address = instance.address();
            const boundHost =
                address && typeof address === "object" && address.address ? address.address : host;
            const boundPort = address && typeof address === "object" ? address.port : port;
            const url = formatServerUrl(boundHost, boundPort);
            serverInfo = { server: instance, host: boundHost, port: boundPort, url };
            console.log(`Music Blocks running at ${url}`);
            console.log("Compression enabled");
            resolve(serverInfo);
        });

        instance.once("error", failStart);
        server = instance;
    });

    if (!settled) {
        startPromise = promise;
    }

    return promise;
}

function stopServer() {
    const activeServer = server;
    const abortStart = cancelPendingStart;
    server = null;
    serverInfo = null;
    startPromise = null;
    cancelPendingStart = null;

    if (typeof abortStart === "function") {
        abortStart();
    }

    if (!activeServer) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        if (typeof activeServer.closeIdleConnections === "function") {
            activeServer.closeIdleConnections();
        }
        activeServer.close(err => {
            if (err && err.code !== "ERR_SERVER_NOT_RUNNING") {
                reject(err);
                return;
            }
            resolve();
        });
    });
}

function listen() {
    return startServer().catch(err => {
        console.error("Failed to start server:", err);
        process.exit(1);
    });
}

function shutdown(exitCode = 0) {
    if (shuttingDown) return;
    shuttingDown = true;

    if (server) {
        console.log("Shutting down server...");
        const timer = setTimeout(() => {
            console.error("Forcing shutdown after timeout");
            process.exit(exitCode);
        }, 10000);
        timer.unref();

        stopServer()
            .then(() => {
                clearTimeout(timer);
                console.log("Server closed");
                process.exit(exitCode);
            })
            .catch(err => {
                clearTimeout(timer);
                console.error("Error while shutting down server:", err);
                process.exit(1);
            });
    } else {
        process.exit(exitCode);
    }
}

if (require.main === module) {
    listen();

    process.on("SIGTERM", () => shutdown(0));
    process.on("SIGINT", () => shutdown(0));
}

app.startServer = startServer;
app.stopServer = stopServer;

module.exports = app;
