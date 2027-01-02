/**
 * @file This contains the prototype of the JavaScript Editor Widget.
 * @author Anindya Kundu
 *
 * @copyright 2020 Anindya Kundu
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of the
 * The GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

/**
 * @class
 * @classdesc pertains to setting up all features of the JavsScript Editor for writing and reviewing
 * corresponding JavaScript code for Music Blocks programs.
 *
 * Private members' names begin with underscore '_".
 */

/* global docById, MusicBlocks, hljs, CodeJar, JSGenerate, JS_API, pubsub, _, announceToScreenReader, makeKeyboardAccessible */

/* exported JSEditor */

class JSEditor {
    /**
     * @constructor
     */
    constructor(activity) {
        this.activity = activity;
        this.isOpen = true;
        this._editorClosed = false;
        this._showingHelp = false;
        this._tooltips = [];

        this.widgetWindow = window.widgetWindows.windowFor(
            this,
            "JavaScript Editor",
            "JavaScript Editor"
        );
        this.widgetWindow.clear();
        this.widgetWindow.show();
        this.widgetWindow.setPosition(160, 132);
        announceToScreenReader(_("JavaScript Editor opened"));

        /** topmost DOM container for the widget contents */
        this._editor = document.createElement("div");

        /** stores CodeJar object for the editor */
        this._jar = null;
        /** editable DOM element hosting the code */
        this._codebox = null;
        /** syntax/error highlight callback used by CodeJar */
        this._highlight = null;
        /** keydown handler that re-highlights undo/redo snapshots from before hljs loaded */
        this._onUndoRedoKeydown = null;
        /** code to be displayed in the editor */
        this._code = null;
        /** actual code backup up when help is shown */
        this._codeBck = null;
        /** stacks the code stands for, with what they exported as then */
        this._codeStacks = new Map();
        /** stacks the code leaves out, which stay as blocks */
        this._skippedStacks = [];
        /** action names by the JavaScript identifiers the code calls them by */
        this._actionNames = new Map();
        /** conversion in flight, so a second press waits on it instead of loading twice */
        this._conversion = null;

        // setup editor window styles
        this._currentStyle = 0;
        this._styles = ["dracula", "github", "railscasts", "vs"].map(name => {
            const link = document.createElement("link");
            link.href = `././lib/codejar/styles/${name}.min.css`;
            link.rel = "stylesheet";
            link.disabled = "true";
            document.head.appendChild(link);
            return link;
        });
        this._styles[this._currentStyle].removeAttribute("disabled");
        this._addErrorStyles();

        this._setup();
        this._setLinesCount(this._code);
    }

    /**
     * Adds CSS styles for error highlighting
     * @returns {void}
     */
    _addErrorStyles() {
        if (document.getElementById("js-error-styles")) {
            return;
        }

        const style = document.createElement("style");
        style.id = "js-error-styles";
        style.textContent = `
            .error {
                background-color: #ff4444 !important;
                color: white !important;
                border-radius: 2px;
                padding: 1px 2px;
                position: relative;
            }
            
            .hljs-keyword {
                color: #007acc !important;
                font-weight: bold;
            }
            
            .hljs-built_in {
                color: #00d4aa !important;
            }
            
            .hljs-title.function_ {
                color: #ffcc00 !important;
            }
            
            .hljs-number {
                color: #4ec9b0 !important;
            }
            
            .hljs-string {
                color: #ff8c00 !important;
            }
            
            .hljs-subst {
                color: #ff8c00 !important;
                background-color: rgba(255, 140, 0, 0.1) !important;
            }
            
            .hljs-comment {
                color: #57a64a !important;
                font-style: italic;
            }
            
            .hljs-title.class_ {
                color: #c586c0 !important;
            }
            
            .hljs-variable {
                color: #4fc1ff !important;
            }
            
            .hljs-params {
                color: #4fc1ff !important;
            }
            
            .hljs-property {
                color: #ff79c6 !important;
            }
            
            .hljs-literal {
                color: #007acc !important;
            }
            
            .hljs-type {
                color: #00d4aa !important;
            }
            
            .hljs-operator {
                color: #ffffff !important;
            }
            
            .hljs-punctuation {
                color: #cccccc !important;
            }
            
            .hljs-regexp {
                color: #ff5555 !important;
            }
            
            .hljs-symbol {
                color: #ffcc00 !important;
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Highlights syntax errors in the editor
     * @param {HTMLElement} editor - the editor element
     * @returns {void}
     */
    _highlightErrors(editor) {
        const existingErrors = editor.querySelectorAll(".error");
        existingErrors.forEach(el => {
            const text = el.textContent;
            el.replaceWith(text);
        });

        try {
            const code = editor.textContent;
            acorn.parse(code, { ecmaVersion: 2020 });
        } catch (error) {
            if (error.pos !== undefined) {
                this._markErrorAtPosition(editor, error.pos, error.message);
            }

            JSEditor.logConsole(
                _("Syntax Error at position %s:").replace("%s", error.pos) + ` ${error.message}`
            );
        }
    }

    /**
     * Marks an error at a specific position in the editor
     * @param {HTMLElement} editor - the editor element
     * @param {Number} position - the character position of the error
     * @param {String} message - the error message
     * @returns {void}
     */
    _markErrorAtPosition(editor, position, message) {
        const text = editor.textContent;

        let errorStart = position;
        let errorEnd = position;

        while (errorStart > 0) {
            const char = text.charAt(errorStart - 1);
            if (
                char === " " ||
                char === "\n" ||
                char === "\t" ||
                char === ";" ||
                char === "{" ||
                char === "}" ||
                char === "(" ||
                char === ")" ||
                char === ","
            ) {
                break;
            }
            errorStart--;
        }

        while (errorEnd < text.length) {
            const char = text.charAt(errorEnd);
            if (
                char === " " ||
                char === "\n" ||
                char === "\t" ||
                char === ";" ||
                char === "{" ||
                char === "}" ||
                char === "(" ||
                char === ")" ||
                char === ","
            ) {
                break;
            }
            errorEnd++;
        }

        if (errorStart === errorEnd) {
            errorEnd = Math.min(errorStart + 1, text.length);
        }

        this._markErrorSpan(editor, errorStart, errorEnd, message);
    }

    /**
     * Marks an error span in the editor by wrapping the error range inside
     * the existing DOM tree. Unlike the previous approach that replaced the
     * entire editor content with plain text (destroying hljs highlighting),
     * this walks the text nodes with a TreeWalker and only wraps the
     * overlapping portions, preserving all syntax-highlighting spans.
     *
     * @param {HTMLElement} editor - the editor element
     * @param {Number} start - the start character position of the error
     * @param {Number} end - the end character position of the error
     * @param {String} message - the error message (shown as tooltip)
     * @returns {void}
     */
    _markErrorSpan(editor, start, end, message) {
        const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null);
        let charOffset = 0;
        let node;
        const nodesToWrap = [];

        // Collect all text nodes that overlap with the error range [start, end)
        while ((node = walker.nextNode())) {
            const nodeStart = charOffset;
            const nodeEnd = charOffset + node.textContent.length;

            if (nodeEnd > start && nodeStart < end) {
                nodesToWrap.push({
                    node,
                    overlapStart: Math.max(0, start - nodeStart),
                    overlapEnd: Math.min(node.textContent.length, end - nodeStart)
                });
            }

            charOffset = nodeEnd;
            if (charOffset >= end) break;
        }

        // Process in reverse order so earlier node positions remain valid
        for (let i = nodesToWrap.length - 1; i >= 0; i--) {
            const { node: textNode, overlapStart, overlapEnd } = nodesToWrap[i];
            const content = textNode.textContent;

            const beforeText = content.substring(0, overlapStart);
            const errorText = content.substring(overlapStart, overlapEnd);
            const afterText = content.substring(overlapEnd);

            const fragment = document.createDocumentFragment();

            if (beforeText) {
                fragment.appendChild(document.createTextNode(beforeText));
            }

            const errorSpan = document.createElement("span");
            errorSpan.className = "error";
            errorSpan.title = String(message);
            errorSpan.textContent = errorText;
            fragment.appendChild(errorSpan);

            if (afterText) {
                fragment.appendChild(document.createTextNode(afterText));
            }

            textNode.parentNode.replaceChild(fragment, textNode);
        }
    }

    /**
     * Renders the editor and all the subcomponents in the DOM.
     * Sets up CodeJar.
     * @returns {void}
     */

    _setup() {
        const defaultOnClose = this.widgetWindow.onclose.bind(this.widgetWindow);
        this.widgetWindow.onclose = () => {
            if (this._resizeHandlers) {
                document.removeEventListener("mousemove", this._resizeHandlers.doResize);
                document.removeEventListener("mouseup", this._resizeHandlers.stopResize);
                this._resizeHandlers = null;
            }
            // Each open() adds a fresh set of theme <link> elements to
            // document.head (see constructor); remove this instance's set
            // on close so repeated open/close cycles don't leak them.
            if (this._tooltips) {
                for (const tooltipBox of this._tooltips) {
                    tooltipBox.remove();
                }
                this._tooltips = null;
            }
            if (this._styles) {
                for (const link of this._styles) {
                    link.remove();
                }
                this._styles = null;
            }
            if (this._codebox && this._onUndoRedoKeydown) {
                this._codebox.removeEventListener("keydown", this._onUndoRedoKeydown);
                this._onUndoRedoKeydown = null;
            }
            this._editorClosed = true;
            this.isOpen = false;
            announceToScreenReader(_("JavaScript Editor closed"));
            defaultOnClose();
        };

        this.widgetWindow.onmaximize = () => {
            const editor = this.widgetWindow.getWidgetBody().childNodes[0];
            editor.style.width = this.widgetWindow._maximized ? "100%" : "39rem";
            editor.style.height = this.widgetWindow._maximized
                ? `calc(100vh - ${64 + 33}px)`
                : `${docById("overlayCanvas").height - 33 - 128 - 12}px`;
        };

        this._editor.style.width = "39rem";
        this._editor.style.height = `${docById("overlayCanvas").height - 33 - 128 - 12}px`;
        this._editor.style.display = "flex";
        this._editor.style.flexDirection = "column";
        this._editor.addEventListener("focusin", () => {
            if (window.widgetWindows && window.widgetWindows.focused !== this.widgetWindow) {
                this.widgetWindow.takeFocus();
            }
        });

        const menubar = document.createElement("div");
        menubar.classList.add("mb-w-full");
        menubar.setAttribute("role", "toolbar");
        menubar.setAttribute("aria-label", _("JavaScript Editor"));
        menubar.style.height = "3rem";
        menubar.style.display = "flex";
        menubar.style.flexDirection = "row";
        menubar.style.justifyContent = "space-between";
        menubar.style.background = "#1e88e5";
        menubar.style.color = "white";

        const menuLeft = document.createElement("div");
        menuLeft.style.height = "3rem";
        menuLeft.style.display = "flex";
        menuLeft.style.flexDirection = "row";
        menuLeft.style.justifyContent = "end";
        menuLeft.style.alignItems = "center";

        const generateTooltip = (targetButton, tooltipText, positionOfTooltip = "bottom") => {
            const tooltipBox = document.createElement("div");
            const tooltip = document.createElement("div");
            let hideTimer = null;
            let isHovered = false;
            let isFocused = false;

            tooltipBox.appendChild(tooltip);

            document.body.appendChild(tooltipBox);
            if (this._tooltips) {
                this._tooltips.push(tooltipBox);
            }

            const showTooltip = () => {
                if (hideTimer) {
                    clearTimeout(hideTimer);
                    hideTimer = null;
                }
                const rect = targetButton.getBoundingClientRect();

                tooltip.style.position = "absolute";
                tooltip.style.visibility = "visible";
                tooltip.style.opacity = "1";
                tooltip.style.transition = "opacity 0.2s ease-in-out";
                tooltip.style.marginTop = "-10px";
                tooltip.style.background = "#333";
                tooltip.style.color = "#fff";
                tooltip.style.padding = "0.5rem";
                tooltip.style.borderRadius = "10px";
                tooltip.style.zIndex = "99999";
                tooltip.style.fontSize = "1rem";
                tooltip.style.whiteSpace = "nowrap";
                tooltip.textContent = tooltipText;

                tooltip.style.top = `${
                    rect.bottom + window.scrollY + (positionOfTooltip !== "bottom" ? -30 : 20)
                }px`;
                tooltip.style.left = `${
                    rect.left + window.scrollX + (positionOfTooltip !== "bottom" ? -135 : 0)
                }px`;
            };

            const hideTooltip = () => {
                if (hideTimer) {
                    clearTimeout(hideTimer);
                }
                tooltip.style.opacity = "0";
                hideTimer = setTimeout(() => {
                    tooltip.style.visibility = "hidden";
                    hideTimer = null;
                }, 250);
            };

            const syncTooltipVisibility = () => {
                if (isHovered || isFocused) {
                    showTooltip();
                } else {
                    hideTooltip();
                }
            };

            targetButton.addEventListener("mouseover", () => {
                isHovered = true;
                syncTooltipVisibility();
            });
            targetButton.addEventListener("focus", () => {
                try {
                    isFocused = targetButton.matches(":focus-visible");
                } catch (e) {
                    isFocused = true;
                }
                syncTooltipVisibility();
            });
            targetButton.addEventListener("mouseout", () => {
                isHovered = false;
                syncTooltipVisibility();
            });
            targetButton.addEventListener("blur", () => {
                isFocused = false;
                syncTooltipVisibility();
            });

            return tooltip;
        };

        const helpBtn = document.createElement("span");
        helpBtn.id = "js_editor_help_btn";
        helpBtn.classList.add("material-icons");
        helpBtn.style.borderRadius = "50%";
        helpBtn.style.padding = ".25rem";
        helpBtn.style.marginLeft = ".75rem";
        helpBtn.style.fontSize = "2rem";
        helpBtn.style.background = "#2196f3";
        helpBtn.style.cursor = "pointer";
        helpBtn.textContent = "help_outline";
        helpBtn.onclick = this._toggleHelp.bind(this);
        makeKeyboardAccessible(helpBtn, _("Help"));
        helpBtn.setAttribute("aria-pressed", "false");
        menuLeft.appendChild(helpBtn);
        generateTooltip(helpBtn, _("Help"));

        const generateBtn = document.createElement("span");
        generateBtn.classList.add("material-icons");
        generateBtn.style.borderRadius = "50%";
        generateBtn.style.padding = ".25rem";
        generateBtn.style.marginLeft = ".75rem";
        generateBtn.style.fontSize = "2rem";
        generateBtn.style.background = "#2196f3";
        generateBtn.style.cursor = "pointer";
        generateBtn.textContent = "autorenew";
        generateBtn.onclick = this._resetCode.bind(this);
        makeKeyboardAccessible(generateBtn, _("Reset Code"));
        menuLeft.appendChild(generateBtn);
        generateTooltip(generateBtn, _("Reset Code"));

        const runBtn = document.createElement("span");
        runBtn.classList.add("material-icons");
        runBtn.style.borderRadius = "50%";
        runBtn.style.padding = ".25rem";
        runBtn.style.marginLeft = ".75rem";
        runBtn.style.fontSize = "2rem";
        runBtn.style.background = "#2196f3";
        runBtn.style.cursor = "pointer";
        runBtn.textContent = "play_arrow";
        runBtn.onclick = this._runCode.bind(this);
        makeKeyboardAccessible(runBtn, _("Play"));
        runBtn.setAttribute("aria-disabled", "false");
        this._runBtn = runBtn;
        menuLeft.appendChild(runBtn);
        menubar.appendChild(menuLeft);
        generateTooltip(runBtn, _("Play"));

        const convertBtn = document.createElement("span");
        convertBtn.classList.add("material-icons");
        convertBtn.style.borderRadius = "50%";
        convertBtn.style.padding = ".25rem";
        convertBtn.style.marginLeft = ".75rem";
        convertBtn.style.fontSize = "2rem";
        convertBtn.style.background = "#2196f3";
        convertBtn.style.cursor = "pointer";
        convertBtn.textContent = "transform";
        convertBtn.onclick = this._codeToBlocks.bind(this);
        makeKeyboardAccessible(convertBtn, _("Convert JavaScript to Blocks"));
        convertBtn.setAttribute("aria-disabled", "false");
        this._convertBtn = convertBtn;
        menuLeft.appendChild(convertBtn);
        menubar.appendChild(menuLeft);
        generateTooltip(convertBtn, _("Convert JavaScript to Blocks"));

        const menuRight = document.createElement("div");
        menuRight.style.height = "3rem";
        menuRight.style.display = "flex";
        menuRight.style.flexDirection = "row";
        menuRight.style.justifyContent = "end";
        menuRight.style.alignItems = "center";

        const styleBtn = document.createElement("span");
        styleBtn.classList.add("material-icons");
        styleBtn.style.borderRadius = "50%";
        styleBtn.style.padding = ".25rem";
        styleBtn.style.marginRight = ".75rem";
        styleBtn.style.fontSize = "2rem";
        styleBtn.style.background = "#2196f3";
        styleBtn.style.cursor = "pointer";
        styleBtn.textContent = "invert_colors";
        styleBtn.onclick = this._changeStyle.bind(this);
        makeKeyboardAccessible(styleBtn, _("Change theme"));
        menuRight.appendChild(styleBtn);
        menubar.appendChild(menuRight);
        generateTooltip(styleBtn, _("Change theme"), "left");
        this._editor.appendChild(menubar);

        const editorContainer = document.createElement("div");
        editorContainer.id = "editor_container";
        editorContainer.classList.add("mb-w-full");
        editorContainer.style.flex = "2 1 auto";
        editorContainer.style.position = "relative";
        editorContainer.style.background = "#1e88e5";
        editorContainer.style.color = "white";

        const codeLines = document.createElement("div");
        codeLines.id = "editorLines";
        codeLines.style.width = "2rem";
        codeLines.style.height = "100%";
        codeLines.style.position = "absolute";
        codeLines.style.top = "0";
        codeLines.style.left = "0";
        codeLines.style.zIndex = "99";
        codeLines.style.overflow = "hidden";
        codeLines.style.boxSizing = "border-box";
        codeLines.style.padding = ".25rem .5rem";
        codeLines.style.fontFamily = '"PT Mono", monospace';
        codeLines.style.fontSize = "14px";
        codeLines.style.fontWeight = "400";
        codeLines.style.letterSpacing = "normal";
        codeLines.style.lineHeight = "20px";
        codeLines.style.background = "rgba(255, 255, 255, 0.075)";
        codeLines.style.color = "rgba(255, 255, 255, 0.7)";
        codeLines.style.textAlign = "right";
        editorContainer.appendChild(codeLines);

        const debugButtons = document.createElement("div");
        debugButtons.id = "debugButtons";
        debugButtons.style.width = "1.5rem";
        debugButtons.style.height = "100%";
        debugButtons.style.position = "absolute";
        debugButtons.style.top = "0";
        debugButtons.style.left = "2rem";
        debugButtons.style.zIndex = "98";
        debugButtons.style.overflow = "hidden";
        debugButtons.style.boxSizing = "border-box";
        debugButtons.style.padding = ".25rem .25rem";
        debugButtons.style.fontFamily = '"PT Mono", monospace';
        debugButtons.style.fontSize = "12px";
        debugButtons.style.fontWeight = "400";
        debugButtons.style.letterSpacing = "normal";
        debugButtons.style.lineHeight = "20px";
        debugButtons.style.background = "rgba(255, 255, 255, 0.05)";
        debugButtons.style.color = "rgba(255, 255, 255, 0.5)";
        debugButtons.classList.add("mb-text-center");
        debugButtons.style.pointerEvents = "none";
        editorContainer.appendChild(debugButtons);

        const codebox = document.createElement("div");
        codebox.classList.add("editor");
        codebox.classList.add("language-javascript");
        codebox.classList.add("mb-w-full");
        codebox.setAttribute("role", "textbox");
        codebox.setAttribute("aria-multiline", "true");
        codebox.setAttribute("aria-label", _("JavaScript Editor"));
        codebox.setAttribute("dir", "ltr");
        codebox.style.height = "100%";
        codebox.style.position = "absolute";
        codebox.style.top = "0";
        codebox.style.left = "0";
        codebox.style.boxSizing = "border-box";
        codebox.style.padding = ".25rem .25rem .25rem 4.25rem";
        codebox.style.fontFamily = '"PT Mono", monospace';
        codebox.style.fontSize = "14px";
        codebox.style.fontWeight = "400";
        codebox.style.letterSpacing = "normal";
        codebox.style.lineHeight = "20px";
        codebox.style.tabSize = "4";
        codebox.style.cursor = "text";
        editorContainer.appendChild(codebox);
        this._editor.appendChild(editorContainer);

        const divider = document.createElement("div");
        divider.id = "editor_divider";
        divider.classList.add("mb-w-full");
        divider.style.height = "5px";
        divider.style.cursor = "row-resize";
        divider.style.background = "gray";
        divider.style.position = "relative";
        this._editor.appendChild(divider);

        const consolelabel = document.createElement("div");
        consolelabel.id = "console_label";
        consolelabel.classList.add("mb-w-full");
        consolelabel.style.flex = "0 0 auto";
        consolelabel.style.boxSizing = "border-box";
        consolelabel.style.borderTop = "1px solid gray";
        consolelabel.style.borderBottom = "1px solid gray";
        consolelabel.style.padding = ".25rem";
        consolelabel.style.fontFamily = '"PT Mono", monospace';
        consolelabel.style.fontSize = "14px";
        consolelabel.style.fontWeight = "700";
        consolelabel.style.lineHeight = "20px";
        consolelabel.style.color = "indigo";
        consolelabel.style.background = "white";
        consolelabel.style.display = "flex";
        consolelabel.style.justifyContent = "space-between";
        consolelabel.textContent = "\u00a0\u00a0\u00a0\u00a0" + _("CONSOLE");
        this._editor.appendChild(consolelabel);

        const arrowBtn = document.createElement("span");
        arrowBtn.id = "editor_console_btn";
        arrowBtn.classList.add("material-icons");
        arrowBtn.style.padding = ".25rem";
        arrowBtn.style.fontSize = "2rem";
        arrowBtn.style.cursor = "pointer";
        arrowBtn.style.lineHeight = "0.75rem";
        arrowBtn.style.marginLeft = "0";
        arrowBtn.textContent = "keyboard_arrow_down";
        arrowBtn.onclick = this._toggleConsole.bind(this);
        makeKeyboardAccessible(arrowBtn, _("Toggle Console"));
        arrowBtn.setAttribute("aria-expanded", "true");
        consolelabel.appendChild(arrowBtn);
        generateTooltip(arrowBtn, _("Toggle Console"), "left");

        const editorconsole = document.createElement("div");
        editorconsole.id = "editorConsole";
        editorconsole.classList.add("mb-w-full");
        editorconsole.setAttribute("role", "log");
        editorconsole.setAttribute("aria-live", "polite");
        editorconsole.setAttribute("aria-label", _("CONSOLE"));
        editorconsole.style.flex = "1 1 auto";
        editorconsole.style.overflow = "auto";
        editorconsole.style.boxSizing = "border-box";
        editorconsole.style.padding = ".25rem";
        editorconsole.style.fontFamily = '"PT Mono", monospace';
        editorconsole.style.fontSize = "14px";
        editorconsole.style.fontWeight = "400";
        editorconsole.style.lineHeight = "20px";
        editorconsole.style.background = "lightcyan";
        editorconsole.style.cursor = "text";
        this._editor.appendChild(editorconsole);

        const highlight = editor => {
            // Apply syntax highlighting if highlight.js is available
            if (window.hljs) {
                try {
                    // Remove any existing highlighting classes to ensure clean re-highlighting
                    editor.removeAttribute("data-highlighted");

                    // Configure highlight.js for JavaScript
                    hljs.configure({
                        languages: ["javascript"]
                    });

                    // Try modern API first (v11+), fallback to legacy API (v9-10)
                    if (typeof hljs.highlightElement === "function") {
                        hljs.highlightElement(editor);
                    } else if (typeof hljs.highlightBlock === "function") {
                        // Legacy API for older highlight.js versions
                        hljs.highlightBlock(editor);
                    }
                } catch (e) {
                    // Silently handle highlighting errors to prevent editor crashes
                    console.warn("Syntax highlighting failed:", e);
                }
            }

            // Always add error highlighting (works independently of hljs)
            this._highlightErrors(editor);
        };

        this._codebox = codebox;
        this._highlight = highlight;
        this._onUndoRedoKeydown = e => {
            const key = typeof e.key === "string" ? e.key.toLowerCase() : "";
            const isUndoRedo =
                ((e.ctrlKey || e.metaKey) && key === "z") ||
                (e.ctrlKey && !e.metaKey && key === "y");
            if (!isUndoRedo || !window.hljs) {
                return;
            }
            setTimeout(() => {
                if (
                    !this._editorClosed &&
                    window.hljs &&
                    this._codebox &&
                    !this._codebox.hasAttribute("data-highlighted")
                ) {
                    this.refreshHighlight();
                }
            }, 0);
        };
        codebox.addEventListener("keydown", this._onUndoRedoKeydown);
        this._jar = new CodeJar(codebox, highlight);

        this.widgetWindow.getWidgetBody().append(this._editor);
        this._generateCode();

        this._jar.updateCode(this._code);
        this._jar.updateOptions({
            tab: " ".repeat(4), // default is '\t'
            indentOn: /[(]$/, // default is /{$/
            spellcheck: false, // default is false
            addClosing: true // default is true
        });
        this._jar.onUpdate(code => {
            if (!this._showingHelp) this._code = code;
            this._setLinesCount(this._code);
        });

        codebox.addEventListener("keydown", e => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                arrowBtn.focus();
            }
        });

        this.widgetWindow.takeFocus();

        this._setupDividerResize(divider, editorContainer, editorconsole, consolelabel);
        this._setupWindowResize();

        window.jsEditor = this;

        this._setupScrollSync();
    }

    /**
     * Re-runs syntax and error highlighting on the live editor DOM once
     * highlight.js finishes loading in the background, without replacing user
     * edits or losing the current selection/caret position or direction.
     * @returns {void}
     */
    refreshHighlight() {
        if (this._editorClosed || !this._codebox || !this._highlight || !window.hljs) {
            return;
        }

        const selection = typeof window.getSelection === "function" ? window.getSelection() : null;
        let savedAnchor = null;
        let savedFocus = null;

        const measureOffset = (node, offset) => {
            const pre = document.createRange();
            pre.selectNodeContents(this._codebox);
            pre.setEnd(node, offset);
            return pre.toString().length;
        };

        if (selection && selection.rangeCount > 0 && selection.anchorNode && selection.focusNode) {
            const anchorInside = this._codebox.contains(selection.anchorNode);
            const focusInside = this._codebox.contains(selection.focusNode);

            if (anchorInside || focusInside) {
                savedAnchor = anchorInside
                    ? {
                          inside: true,
                          offset: measureOffset(selection.anchorNode, selection.anchorOffset)
                      }
                    : { inside: false, node: selection.anchorNode, offset: selection.anchorOffset };
                savedFocus = focusInside
                    ? {
                          inside: true,
                          offset: measureOffset(selection.focusNode, selection.focusOffset)
                      }
                    : { inside: false, node: selection.focusNode, offset: selection.focusOffset };
            }
        }

        this._highlight(this._codebox);

        if (
            savedAnchor &&
            savedFocus &&
            selection &&
            typeof document.createTreeWalker === "function"
        ) {
            const findPos = targetOffset => {
                const walker = document.createTreeWalker(this._codebox, NodeFilter.SHOW_TEXT, null);
                let node = walker.nextNode();
                let remaining = targetOffset;
                while (node) {
                    const len = node.nodeValue.length;
                    if (remaining <= len) {
                        return { node, offset: remaining };
                    }
                    remaining -= len;
                    node = walker.nextNode();
                }
                return { node: this._codebox, offset: this._codebox.childNodes.length };
            };

            const resolveEndpoint = saved =>
                saved.inside ? findPos(saved.offset) : { node: saved.node, offset: saved.offset };

            const anchorPos = resolveEndpoint(savedAnchor);
            const focusPos = resolveEndpoint(savedFocus);

            if (typeof selection.setBaseAndExtent === "function") {
                selection.setBaseAndExtent(
                    anchorPos.node,
                    anchorPos.offset,
                    focusPos.node,
                    focusPos.offset
                );
            } else {
                const restored = document.createRange();
                restored.setStart(anchorPos.node, anchorPos.offset);
                restored.setEnd(focusPos.node, focusPos.offset);
                selection.removeAllRanges();
                selection.addRange(restored);
            }
        }
    }

    /**
     * Setup the draggable divider for resizing the editor and console areas.
     * @param {HTMLElement} divider
     * @param {HTMLElement} editorContainer
     * @param {HTMLElement} editorconsole
     * @param {HTMLElement} consolelabel
     */
    _setupDividerResize(divider, editorContainer, editorconsole, consolelabel) {
        let isResizing = false;
        let resizeRafId = null;
        let latestClientY = 0;

        const onMouseMove = e => {
            if (!isResizing) return;

            latestClientY = e.clientY;

            if (resizeRafId) return;

            resizeRafId = requestAnimationFrame(() => {
                if (!isResizing) {
                    resizeRafId = null;
                    return;
                }

                const clientY = latestClientY;

                const parentRect = this._editor.getBoundingClientRect();
                const menubarHeight = this._menubar ? this._menubar.offsetHeight : 0;
                const availableHeight = this._editor.clientHeight - menubarHeight;
                const dynamicTop = parentRect.top + menubarHeight;

                const newEditorHeight = clientY - dynamicTop;
                const dividerHeight = divider.offsetHeight;
                const consoleHeaderHeight = consolelabel.offsetHeight;
                const newConsoleHeight =
                    availableHeight - newEditorHeight - dividerHeight - consoleHeaderHeight;

                editorContainer.style.flexBasis = `${newEditorHeight}px`;
                editorconsole.style.flexBasis = `${newConsoleHeight}px`;

                resizeRafId = null;
            });
        };

        const onMouseUp = () => {
            isResizing = false;
            if (resizeRafId) {
                cancelAnimationFrame(resizeRafId);
                resizeRafId = null;
            }
            document.removeEventListener("mousemove", onMouseMove);
            document.removeEventListener("mouseup", onMouseUp);
        };

        divider.addEventListener("mousedown", e => {
            isResizing = true;
            document.addEventListener("mousemove", onMouseMove);
            document.addEventListener("mouseup", onMouseUp);
            e.preventDefault();
        });
    }

    /**
     * Setup resize handles for the entire editor window.
     * Allows users to resize by dragging edges (left, right, bottom) and corners.
     * @returns {void}
     */
    _setupWindowResize() {
        const windowFrame = this.widgetWindow._frame;
        const windowBody = this.widgetWindow._body;

        // Create resize handles
        const createHandle = (position, cursor) => {
            const handle = document.createElement("div");
            handle.className = `resize-handle resize-handle-${position}`;
            handle.style.position = "absolute";
            handle.style.zIndex = "1000";

            // Common styles for all handles
            const handleStyles = {
                "right": {
                    top: "32px",
                    right: "0",
                    width: "5px",
                    height: "calc(100% - 32px)",
                    cursor: "ew-resize"
                },
                "left": {
                    top: "32px",
                    left: "0",
                    width: "5px",
                    height: "calc(100% - 32px)",
                    cursor: "ew-resize"
                },
                "bottom": {
                    bottom: "0",
                    left: "0",
                    width: "100%",
                    height: "5px",
                    cursor: "ns-resize"
                },
                "bottom-right": {
                    bottom: "0",
                    right: "0",
                    width: "15px",
                    height: "15px",
                    cursor: "nwse-resize"
                },
                "bottom-left": {
                    bottom: "0",
                    left: "0",
                    width: "15px",
                    height: "15px",
                    cursor: "nesw-resize"
                }
            };

            Object.assign(handle.style, handleStyles[position]);
            handle.style.background = "transparent";
            handle.style.transition = "background 0.2s";

            // Visual feedback on hover
            handle.addEventListener("mouseenter", () => {
                handle.style.background = "rgba(33, 150, 243, 0.3)";
            });
            handle.addEventListener("mouseleave", () => {
                handle.style.background = "transparent";
            });

            return handle;
        };

        // Add handles to window frame
        const handles = {
            right: createHandle("right"),
            left: createHandle("left"),
            bottom: createHandle("bottom"),
            bottomRight: createHandle("bottom-right"),
            bottomLeft: createHandle("bottom-left")
        };

        Object.values(handles).forEach(handle => windowFrame.appendChild(handle));

        // Resize logic
        let isResizing = false;
        let resizeDirection = null;
        let startX, startY, startWidth, startHeight, startLeft, startTop;
        let resizeRafId = null;
        let latestClientX = 0;
        let latestClientY = 0;

        const startResize = (e, direction) => {
            if (this.widgetWindow._maximized) return; // Don't resize when maximized

            isResizing = true;
            resizeDirection = direction;
            startX = e.clientX;
            startY = e.clientY;

            const rect = windowFrame.getBoundingClientRect();
            startWidth = rect.width;
            startHeight = rect.height;
            startLeft = rect.left;
            startTop = rect.top;

            e.preventDefault();
            e.stopPropagation();
        };

        const doResize = e => {
            if (!isResizing) return;

            latestClientX = e.clientX;
            latestClientY = e.clientY;

            if (resizeRafId) return;

            resizeRafId = requestAnimationFrame(() => {
                if (!isResizing || !resizeDirection) {
                    resizeRafId = null;
                    return;
                }

                const clientX = latestClientX;
                const clientY = latestClientY;

                const deltaX = clientX - startX;
                const deltaY = clientY - startY;

                let newWidth = startWidth;
                let newHeight = startHeight;
                let newLeft = startLeft;

                // Calculate new dimensions based on direction
                if (resizeDirection.includes("right")) {
                    newWidth = Math.max(400, startWidth + deltaX);
                }
                if (resizeDirection.includes("left")) {
                    const widthDelta = startWidth - deltaX;
                    if (widthDelta >= 400) {
                        newWidth = widthDelta;
                        newLeft = startLeft + deltaX;
                    }
                }
                if (resizeDirection.includes("bottom")) {
                    newHeight = Math.max(300, startHeight + deltaY);
                }

                // Apply new dimensions
                windowFrame.style.width = newWidth + "px";
                windowFrame.style.height = newHeight + "px";

                if (resizeDirection.includes("left")) {
                    windowFrame.style.left = newLeft + "px";
                }

                // Update editor content size
                const editorDiv = this._editor;
                if (editorDiv) {
                    editorDiv.style.width = newWidth + "px";
                    editorDiv.style.height = newHeight - 32 + "px"; // Subtract title bar height
                }

                resizeRafId = null;
            });
        };

        const stopResize = () => {
            if (!isResizing) return;
            isResizing = false;
            resizeDirection = null;
            if (resizeRafId) {
                cancelAnimationFrame(resizeRafId);
                resizeRafId = null;
            }
        };

        // Attach event listeners
        handles.right.addEventListener("mousedown", e => startResize(e, "right"));
        handles.left.addEventListener("mousedown", e => startResize(e, "left"));
        handles.bottom.addEventListener("mousedown", e => startResize(e, "bottom"));
        handles.bottomRight.addEventListener("mousedown", e => startResize(e, "bottom-right"));
        handles.bottomLeft.addEventListener("mousedown", e => startResize(e, "bottom-left"));

        document.addEventListener("mousemove", doResize);
        document.addEventListener("mouseup", stopResize);

        // Store references so onclose can remove them
        this._resizeHandlers = { doResize, stopResize };
    }

    /**
     * Sets up scroll synchronization between line numbers and debug buttons
     * @returns {void}
     */
    _setupScrollSync() {
        const codebox = document.querySelector(".editor");
        const codeLines = docById("editorLines");
        const debugButtons = docById("debugButtons");

        if (codebox && codeLines && debugButtons) {
            let syncing = false;
            const syncFrom = (source, ...targets) => {
                if (syncing) return;
                syncing = true;
                for (const target of targets) {
                    target.scrollTop = source.scrollTop;
                }
                syncing = false;
            };
            codebox.addEventListener("scroll", () => syncFrom(codebox, codeLines, debugButtons));
            debugButtons.addEventListener("scroll", () => {
                const gutterMax = Math.max(
                    0,
                    debugButtons.scrollHeight - debugButtons.clientHeight
                );
                if (
                    debugButtons.scrollHeight > 0 &&
                    debugButtons.scrollTop >= gutterMax &&
                    codebox.scrollTop > gutterMax
                ) {
                    return;
                }
                syncFrom(debugButtons, codebox, codeLines);
            });
        }
    }

    /**
     * Logs a message to the console of the JSEditor widget.
     *
     * @static
     * @param {String} message
     * @param {String} color - text color
     * @returns {void}
     */
    static logConsole(message, color) {
        if (color === undefined) color = "midnightblue";
        const consoleEl = docById("editorConsole");
        if (consoleEl) {
            if (consoleEl.childNodes.length > 0) {
                consoleEl.appendChild(document.createElement("br"));
            }
            const line = document.createElement("span");
            line.style.color = color;
            line.textContent = message;
            consoleEl.appendChild(line);
        } else {
            // console.error("EDITOR MISSING!");
        }
    }

    static clearConsole() {
        const consoleEl = docById("editorConsole");
        if (consoleEl) {
            consoleEl.textContent = "";
        }
    }

    /**
     * Triggered when the "run" button on the widget is pressed.
     * Evaluates the JavaScript code securely using an AST block mapping to ensure
     * safe block-enforced execution inside the MusicBlocks Engine.
     *
     * @returns {Promise<void>}
     */
    async _runCode() {
        if (this._showingHelp) return;

        JSEditor.clearConsole();

        try {
            acorn.parse(this._code, { ecmaVersion: 2020 });
        } catch (e) {
            JSEditor.logConsole(_("Syntax Error:") + ` ${e.message}`, "red");
            return;
        }

        try {
            await this._codeToBlocks();
            JSEditor.logConsole(_("Code executed successfully!"), "green");

            const playNativeBtn = docById("play");
            if (playNativeBtn) {
                playNativeBtn.click();
            }
        } catch (e) {
            JSEditor.logConsole(_("Sandbox Error:") + ` ${e.message}`, "maroon");
            if (e.stack) {
                JSEditor.logConsole(_("Stack trace:") + ` ${e.stack}`, "maroon");
            }
        }
    }

    /**
     * Update the blocks on canvas based on the JS code in editor.
     *
     * @returns {Promise<void>}
     */
    _codeToBlocks() {
        if (this._showingHelp) return Promise.resolve();

        this._conversion ??= this._convertCode().finally(() => {
            this._conversion = null;
        });
        return this._conversion;
    }

    /**
     * Converts the code in the editor and puts its stacks in place of the ones it was made from.
     *
     * @returns {Promise<void>}
     */
    async _convertCode() {
        JSEditor.clearConsole();
        this._logSkippedStacks();

        try {
            if (!window.ast2blocklist_config && window.ast2blocklist_config_ready) {
                try {
                    await window.ast2blocklist_config_ready;
                } catch {
                    window.ast2blocklist_config_failed = true;
                }
            }

            if (
                !window.ast2blocklist_config &&
                typeof window !== "undefined" &&
                typeof window.require === "function"
            ) {
                try {
                    await new Promise((resolve, reject) => {
                        window.require(
                            ["activity/js-export/ast2blocks.config"],
                            () => {
                                resolve(window.ast2blocklist_config);
                            },
                            reject
                        );
                    });
                } catch {
                    window.ast2blocklist_config_failed = true;
                }
            }

            if (!window.ast2blocklist_config) {
                throw new Error(
                    window.ast2blocklist_config_failed
                        ? _(
                              "JavaScript block conversion is unavailable because its configuration file failed to load."
                          )
                        : _("JavaScript block conversion is still loading. Please try again.")
                );
            }

            let ast = acorn.parse(this._code, { ecmaVersion: 2020 });
            let blockList = AST2BlockList.toBlockList(ast, window.ast2blocklist_config);
            if (!blockList || blockList.length === 0) {
                throw new Error(_("No valid blocks could be generated from the code."));
            }
            this._restoreActionNames(blockList);

            const { blocks } = this.activity;
            await this._whenIdle();
            const replaced = [...this._codeStacks.keys()].filter(blk => this._isLiveRoot(blk));
            JSGenerate.run();
            if (replaced.some(blk => this._snapshot(blk) !== this._codeStacks.get(blk))) {
                throw new Error(
                    _(
                        "The blocks changed after this code was made. Press Reset Code to make it again."
                    )
                );
            }
            await this._trashStacks(replaced);

            // Wait for blocks to be loaded and fully processed before
            // returning. loadNewBlocks processes blocks in async chunks, so
            // we must wait for the "finishedLoading" or "loadFailed" pubsub
            // event of this load.
            const {
                firstBlock,
                endBlock = firstBlock + blockList.length,
                error
            } = await new Promise(resolve => {
                let loadToken = null;
                const settle = payload => {
                    if (loadToken !== null && payload.token !== loadToken) return;
                    pubsub.off("finishedLoading", settle);
                    pubsub.off("loadFailed", settle);
                    resolve(payload);
                };
                pubsub.on("finishedLoading", settle);
                pubsub.on("loadFailed", settle);
                const next = blocks.blockList.length;
                try {
                    loadToken = blocks.loadNewBlocks(blockList);
                } catch (e) {
                    settle({ firstBlock: next, endBlock: blocks.blockList.length, error: e });
                }
            });
            const loaded = [...blockList.keys()]
                .map(i => firstBlock + i)
                .filter(blk => blk < endBlock && this._isLiveRoot(blk));

            blocks.trashStacks.push(...replaced);
            if (error) {
                // Put the stacks back as they were, so trying again finds them.
                await this._trashStacks(loaded);
                for (const blk of replaced) {
                    this.activity._restoreTrashById(blk);
                }
                throw error;
            }
            // A stack edited while other loads finish no longer matches the code.
            const fresh = loaded.map(blk => this._blocksOf(blk));
            await this._whenIdle();
            JSGenerate.run();
            this._codeStacks = new Map(
                loaded.map((blk, i) => [
                    blk,
                    this._blocksOf(blk) === fresh[i] ? this._snapshot(blk) : null
                ])
            );
        } catch (e) {
            JSEditor.logConsole(
                "message" in e ? e.message : e.prefix + this._code.substring(e.start, e.end),
                "red"
            );
            throw e;
        }
    }

    /**
     * Triggered when the widget is opened or when the "generate" button is pressed.
     * Interfaces with JSGenerate to generate JavaScript code from the blocks stacks.
     *
     * @returns {void}
     */
    _generateCode() {
        JSGenerate.run(true);
        this._code = JSGenerate.code;
        this._codeStacks = JSGenerate.stackASTs;
        this._skippedStacks = JSGenerate.skippedStacks;
        this._actionNames = JSGenerate.actionIdentifiers;
        this._jar.updateCode(this._code);
        this._setLinesCount(this._code);
        const helpBtn = docById("js_editor_help_btn");
        if (helpBtn) {
            helpBtn.style.color = "white";
            helpBtn.setAttribute("aria-pressed", "false");
        }
        if (this._runBtn) this._runBtn.setAttribute("aria-disabled", "false");
        if (this._convertBtn) this._convertBtn.setAttribute("aria-disabled", "false");
        this._showingHelp = false;

        JSEditor.clearConsole();
        this._logSkippedStacks();
    }

    /**
     * Triggered when the "Reset Code" button is pressed. Waits for a conversion in flight, so
     * the code is made from the blocks it leaves.
     *
     * @returns {Promise<void>}
     */
    async _resetCode() {
        await this._conversion?.catch(() => {});
        this._generateCode();
    }

    /**
     * Lists the stacks the code leaves out, which stay as blocks.
     *
     * @returns {void}
     */
    _logSkippedStacks() {
        for (const { name, error } of this._skippedStacks) {
            JSEditor.logConsole(
                `${_("Kept as blocks, not in the code:")} ${name ?? _("start")} (${error})`,
                "darkorange"
            );
        }
        if (typeof ASTUtils !== "undefined" && ASTUtils.skippedBlocks?.size > 0) {
            const skipped = [...ASTUtils.skippedBlocks].sort().join(", ");
            JSEditor.logConsole(
                `${_("Partial JavaScript export, skipped blocks without mapping:")} ${skipped}`,
                "darkorange"
            );
        }
    }

    /**
     * Trashes stacks, but not the loose calls that trashing an action takes along. The stacks
     * are kept out of Undo and out of the user's trash, which drops its oldest stacks past a
     * limit.
     *
     * @param {Number[]} stacks - top blocks of the stacks
     * @returns {Promise<void>} resolves once their actions have left the palette
     */
    _trashStacks(stacks) {
        const { blocks } = this.activity;
        const actions = stacks.filter(blk => blocks.blockList[blk].name === "action").length;
        const inStacks = new Set(
            stacks.flatMap(blk => {
                blocks.findDragGroup(blk);
                return blocks.dragGroup;
            })
        );
        const others = blocks.blockList.filter(
            block => block && !block.trash && !inStacks.has(block.blockIndex)
        );
        const userTrash = blocks.trashStacks.splice(0);
        for (const blk of stacks) {
            blocks.sendStackToTrash(blocks.blockList[blk], false);
            blocks.trashStacks.length = 0;
        }
        blocks.trashStacks.push(...userTrash);
        for (const block of others.filter(block => block.trash)) {
            block.trash = false;
            block.show();
        }
        // A trashed action leaves the palette late, so a namesake loads after that.
        return new Promise(resolve => setTimeout(resolve, 100 * actions));
    }

    /**
     * Gives actions and their calls back the names the code was made with, which may not be
     * JavaScript identifiers, so stacks left as blocks still find them.
     *
     * @param {Array} blockList - blocks converted from the code
     * @returns {void}
     */
    _restoreActionNames(blockList) {
        for (const [, block, , , connections] of blockList) {
            const named =
                block === "action"
                    ? blockList[connections[1]]?.[1][1]
                    : ["nameddo", "nameddoArg"].includes(block[0]) && block[1];
            if (named && this._actionNames.has(named.value)) {
                named.value = this._actionNames.get(named.value);
            }
        }
    }

    /**
     * Whether blk is the top of a live stack, including a block a failed load left without
     * connections.
     *
     * @param {Number} blk - Block index in blocks.blockList
     * @returns {Boolean}
     */
    _isLiveRoot(blk) {
        const block = this.activity.blocks.blockList[blk];
        return Boolean(block) && !block.trash && (block.connections[0] ?? null) === null;
    }

    /**
     * What a stack stands for in the code: what it exports as, or its blocks if it is a loose
     * stack, which does not export alone.
     *
     * @param {Number} blk - Block index in blocks.blockList
     * @returns {String}
     */
    _snapshot(blk) {
        return JSGenerate.stackASTs.get(blk) ?? this._blocksOf(blk);
    }

    /**
     * The blocks of a stack with their values and connections.
     *
     * @param {Number} blk - Block index in blocks.blockList
     * @returns {String}
     */
    _blocksOf(blk) {
        const { blocks } = this.activity;
        blocks.findDragGroup(blk);
        return JSON.stringify(
            blocks.dragGroup.map(i => {
                const { name, value, connections } = blocks.blockList[i];
                return [name, value, connections];
            })
        );
    }

    /**
     * Waits for every load in the queue to end, so the blocks read next are whole.
     *
     * @returns {Promise<void>}
     */
    async _whenIdle() {
        const { blocks } = this.activity;
        while (blocks.isLoading()) {
            await new Promise(resolve => {
                const done = () => {
                    pubsub.off("finishedLoading", done);
                    pubsub.off("loadFailed", done);
                    resolve();
                };
                pubsub.on("finishedLoading", done);
                pubsub.on("loadFailed", done);
            });
        }
    }

    /**
     * Refreshes the line numbers by the code in the editor.
     *
     * @param {String} code - corresponding code (to find the number of lines)
     * @returns {void}
     */
    _setLinesCount(code) {
        if (!docById("editorLines")) return;

        const linesCount = code.replace(/\n+$/, "\n").split("\n").length;
        let text = "";
        for (let i = 1; i < linesCount; i++) {
            text += `${i}\n`;
        }
        docById("editorLines").innerText = text;

        // Update debug buttons
        this._updateDebugButtons(code);
    }

    /**
     * Updates debug buttons for each line of code
     *
     * @param {String} code - the code to create debug buttons for
     * @returns {void}
     */
    _updateDebugButtons(code) {
        const debugContainer = docById("debugButtons");
        if (!debugContainer) return;

        const focusedIndex = Array.prototype.indexOf.call(
            debugContainer.children,
            document.activeElement
        );
        const lines = code.replace(/\n+$/, "\n").split("\n");
        const fragment = document.createDocumentFragment();

        for (let i = 0; i < lines.length; i++) {
            const lineNumber = i;
            const lineContent = lines[i].trim();
            const hasDebugger = lineContent === "debugger;" || lineContent.includes("debugger;");

            const btnDiv = document.createElement("div");
            btnDiv.style.height = "20px";
            btnDiv.style.lineHeight = "20px";

            const scrollCodeToLine = () => {
                const codebox = this._editor
                    ? this._editor.querySelector(".editor")
                    : document.querySelector(".editor");
                const codeLines = docById("editorLines");
                if (!codebox || !codebox.clientHeight) return;
                const { top: lineTop, bottom: lineBottom } = this._getRenderedLineBounds(
                    codebox,
                    lineNumber,
                    20
                );
                let nextScrollTop = codebox.scrollTop;
                if (lineTop < nextScrollTop) {
                    nextScrollTop = Math.max(0, lineTop);
                } else if (lineBottom > nextScrollTop + codebox.clientHeight) {
                    nextScrollTop = lineBottom - codebox.clientHeight;
                }
                if (nextScrollTop !== codebox.scrollTop) {
                    codebox.scrollTop = nextScrollTop;
                    debugContainer.scrollTop = nextScrollTop;
                    if (codeLines) codeLines.scrollTop = nextScrollTop;
                }
            };

            if (lineContent === "") {
                btnDiv.textContent = "\u00a0";
            } else if (hasDebugger) {
                const removeLabel = `Remove debugger from line ${lineNumber + 1}`;
                btnDiv.style.cursor = "pointer";
                btnDiv.style.opacity = "1";
                btnDiv.style.pointerEvents = "auto";
                btnDiv.style.borderRadius = "4px";
                btnDiv.title = removeLabel;
                btnDiv.textContent = "🔴";
                btnDiv.addEventListener("focus", scrollCodeToLine);
                btnDiv.addEventListener("click", () => {
                    if (window.jsEditor) window.jsEditor._removeDebuggerFromLine(lineNumber);
                });
                makeKeyboardAccessible(btnDiv, removeLabel);
                btnDiv.setAttribute("aria-pressed", "true");
            } else {
                const addLabel = `Add breakpoint to line ${lineNumber + 1}`;
                btnDiv.style.cursor = "pointer";
                btnDiv.style.opacity = "0";
                btnDiv.style.transition = "opacity 0.2s ease-in-out";
                btnDiv.style.pointerEvents = "auto";
                btnDiv.title = addLabel;
                btnDiv.textContent = "🔴";

                let btnHovered = false;
                let btnFocused = false;
                const syncBtnOpacity = () => {
                    btnDiv.style.opacity = btnHovered || btnFocused ? "1" : "0";
                };
                btnDiv.addEventListener("mouseenter", () => {
                    btnHovered = true;
                    syncBtnOpacity();
                });
                btnDiv.addEventListener("focus", () => {
                    btnFocused = true;
                    syncBtnOpacity();
                    scrollCodeToLine();
                });
                btnDiv.addEventListener("mouseleave", () => {
                    btnHovered = false;
                    syncBtnOpacity();
                });
                btnDiv.addEventListener("blur", () => {
                    btnFocused = false;
                    syncBtnOpacity();
                });
                btnDiv.addEventListener("click", () => {
                    if (window.jsEditor) window.jsEditor._addDebuggerToLine(lineNumber);
                });
                makeKeyboardAccessible(btnDiv, addLabel);
                btnDiv.setAttribute("aria-pressed", "false");
            }
            fragment.appendChild(btnDiv);
        }

        debugContainer.textContent = "";
        debugContainer.appendChild(fragment);
        if (focusedIndex >= 0) {
            const children = debugContainer.children;
            if (children[focusedIndex] && children[focusedIndex].tabIndex === 0) {
                children[focusedIndex].focus();
            } else {
                let target = null;
                const maxOffset = Math.max(focusedIndex, children.length - 1 - focusedIndex);
                for (let offset = 1; offset <= maxOffset; offset++) {
                    const prev = children[focusedIndex - offset];
                    if (prev && prev.tabIndex === 0) {
                        target = prev;
                        break;
                    }
                    const next = children[focusedIndex + offset];
                    if (next && next.tabIndex === 0) {
                        target = next;
                        break;
                    }
                }
                if (target) {
                    target.focus();
                } else {
                    const codebox = this._editor
                        ? this._editor.querySelector(".editor")
                        : document.querySelector(".editor");
                    if (codebox && typeof codebox.focus === "function") {
                        codebox.focus();
                    }
                }
            }
        }
    }

    /**
     * Returns rendered vertical bounds for a 0-based line within codebox,
     * falling back to fixed lineHeight spacing when layout rects are unavailable.
     *
     * @param {HTMLElement} codebox - editor code container
     * @param {Number} lineNumber - 0-based line index
     * @param {Number} lineHeight - fallback row height in pixels
     * @returns {{ top: Number, bottom: Number }} top and bottom offsets in pixels
     */
    _getRenderedLineBounds(codebox, lineNumber, lineHeight) {
        const fallbackTop = lineNumber * lineHeight;
        const fallback = { top: fallbackTop, bottom: fallbackTop + lineHeight };

        if (
            typeof document.createTreeWalker !== "function" ||
            typeof document.createRange !== "function" ||
            typeof codebox.getBoundingClientRect !== "function"
        ) {
            return fallback;
        }

        const walker = document.createTreeWalker(codebox, NodeFilter.SHOW_TEXT, null);
        let remaining = lineNumber;
        let startNode = null;
        let startOffset = 0;
        let endNode = null;
        let endOffset = 0;
        let node = walker.nextNode();

        while (node) {
            const text = node.nodeValue || "";
            if (!startNode) {
                if (remaining === 0) {
                    startNode = node;
                    startOffset = 0;
                } else {
                    let pos = 0;
                    while (remaining > 0) {
                        const nl = text.indexOf("\n", pos);
                        if (nl === -1) break;
                        remaining--;
                        pos = nl + 1;
                    }
                    if (remaining === 0) {
                        startNode = node;
                        startOffset = pos;
                    }
                }
            }
            if (startNode) {
                const searchFrom = node === startNode ? startOffset : 0;
                const nl = text.indexOf("\n", searchFrom);
                if (nl !== -1) {
                    endNode = node;
                    endOffset = nl;
                    break;
                }
                endNode = node;
                endOffset = text.length;
            }
            node = walker.nextNode();
        }

        if (!startNode) {
            return fallback;
        }

        const range = document.createRange();
        range.setStart(startNode, startOffset);
        range.setEnd(endNode || startNode, endNode ? endOffset : startOffset);
        const lineRect = range.getBoundingClientRect();
        const codeRect = codebox.getBoundingClientRect();

        if (!lineRect || !lineRect.height || lineRect.height <= 0) {
            return fallback;
        }

        return {
            top: codebox.scrollTop + (lineRect.top - codeRect.top),
            bottom: codebox.scrollTop + (lineRect.bottom - codeRect.top)
        };
    }

    /**
     * Adds a debugger statement to a specific line
     *
     * @param {Number} lineNumber - the line number to add debugger to
     * @returns {void}
     */
    _addDebuggerToLine(lineNumber) {
        if (this._showingHelp) return;
        const lines = this._code.split("\n");
        if (lineNumber < 0 || lineNumber >= lines.length || !lines[lineNumber]) {
            return;
        }

        // Check if the line ends with '{' or ';'
        const currentLine = lines[lineNumber].trim();
        if (!currentLine.endsWith("{") && !currentLine.endsWith(";")) {
            JSEditor.logConsole(
                _(
                    "Cannot add breakpoint to line %s. Breakpoints can only be added after lines ending with '{' or ';'"
                ).replace("%s", lineNumber + 1),
                "red"
            );
            return;
        }

        // Prevent adding two breakpoints right next to each other
        if (
            (lines[lineNumber] && lines[lineNumber].trim() === "debugger;") ||
            (lines[lineNumber + 1] && lines[lineNumber + 1].trim() === "debugger;")
        ) {
            JSEditor.logConsole(
                _(
                    "Cannot add breakpoint to line %s because there is already a breakpoint on an adjacent line."
                ).replace("%s", lineNumber + 1),
                "red"
            );
            return;
        }

        let indent = "";
        let extraIndent = "";
        if (lines[lineNumber]) {
            const match = lines[lineNumber].match(/^(\s*)/);
            if (match) indent = match[1];
            if (lines[lineNumber].trim().endsWith("{")) {
                extraIndent = "\t";
            }
        } else if (lines.length > 0) {
            const match = lines[0].match(/^(\s*)/);
            if (match) indent = match[1];
        }
        // Insert debugger statement after the specified line, with matching indentation
        lines.splice(lineNumber + 1, 0, indent + extraIndent + "debugger;");
        this._code = lines.join("\n");
        this._jar.updateCode(this._code);
        this._setLinesCount(this._code);
        JSEditor.logConsole(_("Debugger added to line %s").replace("%s", lineNumber + 1), "green");
    }

    /**
     * Removes a debugger statement from a specific line
     *
     * @param {Number} lineNumber - the line number to remove debugger from
     * @returns {void}
     */
    _removeDebuggerFromLine(lineNumber) {
        if (this._showingHelp) return;
        const lines = this._code.split("\n");
        if (lineNumber < 0 || lineNumber >= lines.length || !lines[lineNumber]) {
            return;
        }
        const currentLine = lines[lineNumber].trim();
        if (currentLine !== "debugger;") {
            return;
        }
        lines.splice(lineNumber, 1);
        this._code = lines.join("\n");
        this._jar.updateCode(this._code);
        this._setLinesCount(this._code);
        JSEditor.logConsole(
            _("Debugger removed from line %s").replace("%s", lineNumber + 1),
            "orange"
        );
    }

    /**
     * Triggered when the help button is played.
     * Toggle help (guide) display.
     *
     * @returns {void}
     */
    _toggleHelp() {
        this._showingHelp = !this._showingHelp;
        const helpBtn = docById("js_editor_help_btn");

        if (this._showingHelp) {
            if (helpBtn) {
                helpBtn.style.color = "gold";
                helpBtn.setAttribute("aria-pressed", "true");
            }
            this._codeBck = this._code;
            this._jar.updateCode(JS_API);
            this._setLinesCount(JS_API);
        } else {
            if (helpBtn) {
                helpBtn.style.color = "white";
                helpBtn.setAttribute("aria-pressed", "false");
            }
            this._jar.updateCode(this._codeBck);
            this._setLinesCount(this._codeBck);
            this._code = this._codeBck;
        }
        if (this._runBtn) this._runBtn.setAttribute("aria-disabled", String(this._showingHelp));
        if (this._convertBtn) {
            this._convertBtn.setAttribute("aria-disabled", String(this._showingHelp));
        }
    }

    /**
     * Triggered when the "change-style" button is pressed.
     * Changes to the next editor style.
     *
     * @param {Object} event
     * @returns {void}
     */
    _changeStyle(event) {
        event.preventDefault();

        this._styles[this._currentStyle].setAttribute("disabled", "true");
        this._currentStyle = (this._currentStyle + 1) % this._styles.length;
        this._styles[this._currentStyle].removeAttribute("disabled");

        const editorLines = docById("editorLines");
        switch (this._styles[this._currentStyle].href.split("/").pop().split(".")[0]) {
            case "dracula":
                editorLines.style.color = "#ffffff";
                editorLines.style.background = "#5a5a5a";
                break;
            case "github":
                editorLines.style.color = "#000000";
                editorLines.style.background = "#eaeaea";
                break;
            case "railscasts":
                editorLines.style.color = "#ffffff";
                editorLines.style.background = "#2b2b2b";
                break;
            case "vs":
                editorLines.style.color = "#000000";
                editorLines.style.background = "#f2f2f2";
                break;
            default:
                editorLines.style.color = "#ffffff";
                editorLines.style.background = "#000000";
                break;
        }
    }

    /**
     * Triggered when the console arrow button is pressed.
     * Toggle console display.
     *
     * @returns {void}
     */
    _toggleConsole() {
        const editorconsole = docById("editorConsole");
        const arrowBtn = docById("editor_console_btn");
        if (this.isOpen) {
            this.isOpen = false;
            editorconsole.style.display = "none";
            if (arrowBtn) {
                arrowBtn.textContent = "keyboard_arrow_up";
                arrowBtn.setAttribute("aria-expanded", "false");
            }
        } else {
            this.isOpen = true;
            editorconsole.style.display = "block";
            if (arrowBtn) {
                arrowBtn.textContent = "keyboard_arrow_down";
                arrowBtn.setAttribute("aria-expanded", "true");
            }
        }
    }

    /**
     * Triggered when the status button is pressed.
     * Opens the status window.
     *
     * @returns {void}
     */
    _triggerStatusWindow() {
        // Check if status window is already open
        if (window.widgetWindows.isOpen("status")) {
            JSEditor.logConsole(_("Status window is already open."), "blue");
            return;
        }

        if (this.activity.logo.statusMatrix === null) {
            this.activity.logo.statusMatrix = new StatusMatrix();
        }

        this.activity.logo.statusMatrix.init(this.activity);
        // this.activity.logo.statusFields = [];
        this.activity.logo.inStatusMatrix = true;

        JSEditor.logConsole(_("Status window opened."), "green");
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { JSEditor };
}
