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

let deferredPrompt;

window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault(); // Prevent automatic browser prompt
    deferredPrompt = event;

    // Show the install button
    const installButton = document.getElementById("installButton");
    if (installButton) {
        installButton.classList.remove("hidden");
    }
});

// Handle install button click
document.addEventListener("DOMContentLoaded", function () {
    const installButton = document.getElementById("installButton");
    if (installButton) {
        installButton.addEventListener("click", async function () {
            if (deferredPrompt) {
                // Show the install prompt
                deferredPrompt.prompt();

                // Wait for user choice
                const { outcome } = await deferredPrompt.userChoice;
                console.log(`User response to the install prompt: ${outcome}`);

                // Clear the deferredPrompt
                deferredPrompt = null;

                // Hide the button
                installButton.classList.add("hidden");
            }
        });
    }
});
