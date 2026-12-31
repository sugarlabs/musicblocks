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

/* exported ast2blocklist_config_ready */

// Deferred, immediately after js/js-export/ast2blocks.config.js in
// index.html. Deferred scripts run in document order, so the config has
// already been tried by the time this runs.
// window.ast2blocklist_config_ready is awaited by js/widgets/jseditor.js
// whenever the JS editor widget resolves the AST2Block config, so it must
// exist (and settle correctly) regardless of whether the config script
// above loaded in time.
window.ast2blocklist_config_failed = false;
window.ast2blocklist_config_ready = window.ast2blocklist_config
    ? Promise.resolve(window.ast2blocklist_config)
    : new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "js/js-export/ast2blocks.config.js";
          script.defer = true;
          script.onload = () => resolve(window.ast2blocklist_config);
          script.onerror = () => {
              window.ast2blocklist_config_failed = true;
              reject(new Error("ast2blocks.config.js failed to load"));
          };
          document.head.appendChild(script);
      });
