const { app, BrowserWindow } = require("electron");

const serverApp = require("./index.js");

let serverUrl = null;

function createWindow(url = serverUrl) {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        title: "Music Blocks",
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            enableRemoteModule: false
        }
    });

    win.loadURL(url);
    return win;
}

app.whenReady()
    .then(() => serverApp.startServer())
    .then(info => {
        serverUrl = info.url;
        createWindow(serverUrl);

        app.on("activate", () => {
            if (BrowserWindow.getAllWindows().length === 0 && serverUrl) {
                createWindow(serverUrl);
            }
        });
    })
    .catch(error => {
        console.error("Failed to start Music Blocks server:", error);
        app.quit();
    });

let isQuittingAfterServerStop = false;

app.on("will-quit", event => {
    if (isQuittingAfterServerStop) {
        return;
    }
    event.preventDefault();
    serverApp
        .stopServer()
        .catch(error => {
            console.error("Failed to stop Music Blocks server:", error);
        })
        .finally(() => {
            isQuittingAfterServerStop = true;
            app.quit();
        });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});
