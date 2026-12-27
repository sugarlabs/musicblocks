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

/* global hljs */

// Highlights code blocks rendered inside widgets (e.g. the JS export viewer)
// once the DOM is ready. hljs is loaded separately and may not always be
// present (e.g. if its CDN script fails), hence the guard.
document.addEventListener("DOMContentLoaded", function () {
    if (window.hljs) hljs.highlightAll();
});
