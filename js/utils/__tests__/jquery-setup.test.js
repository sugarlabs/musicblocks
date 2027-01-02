/**
 * @license
 * MusicBlocks v3.7.1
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
 */

/**
 * @file jquery-setup.test.js
 * @description Tests for js/utils/jquery-setup.js
 */

describe("jquery-setup", () => {
    let readyCallbacks;
    let mockSearch;
    let mockInstance;
    let mockDropdown;
    let originalJQuery;
    let errorSpy;

    beforeEach(() => {
        jest.resetModules();
        jest.useFakeTimers();

        readyCallbacks = [];

        mockDropdown = {
            style: {}
        };

        mockInstance = {
            _renderMenu: jest.fn()
        };

        mockSearch = {
            length: 1,
            data: jest.fn(() => true),
            autocomplete: jest.fn(() => mockInstance)
        };

        errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

        originalJQuery = global.jQuery;

        const mockJQuery = jest.fn(selector => {
            if (selector === document) {
                return {
                    ready: callback => {
                        readyCallbacks.push(callback);
                    }
                };
            }

            if (selector === "#search") {
                return mockSearch;
            }

            return {};
        });

        mockJQuery.ui = {
            autocomplete: {}
        };

        mockJQuery.fn = {
            autocomplete: jest.fn(),
            tooltip: jest.fn()
        };

        mockJQuery.widget = {
            bridge: jest.fn()
        };

        global.jQuery = mockJQuery;
        global.$ = mockJQuery;

        document.body.innerHTML = `
            <input id="search" />
        `;

        document.querySelector = jest.fn(selector => {
            if (selector === "#search") {
                return {
                    getBoundingClientRect: () => ({
                        left: 100,
                        bottom: 200,
                        width: 300
                    })
                };
            }

            return null;
        });
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();

        errorSpy.mockRestore();

        global.jQuery = originalJQuery;
        delete global.$;
        delete window.fixSearchAutocompletePosition;
    });

    test("registers a single document ready callback", () => {
        require("../jquery-setup");

        expect(readyCallbacks).toHaveLength(1);
    });

    test("bridges jQuery UI autocomplete with Materialize autocomplete", () => {
        require("../jquery-setup");

        readyCallbacks[0]();

        expect(jQuery.fn.materializeAutocomplete).toBe(jQuery.fn.autocomplete);

        expect(jQuery.widget.bridge).toHaveBeenCalledTimes(1);

        expect(jQuery.widget.bridge).toHaveBeenCalledWith("autocomplete", jQuery.ui.autocomplete);
    });

    test("does not bridge autocomplete when jQuery.ui.autocomplete is unavailable", () => {
        global.jQuery.ui = {};

        require("../jquery-setup");

        readyCallbacks[0]();

        expect(jQuery.widget.bridge).not.toHaveBeenCalled();

        expect(jQuery.fn.materializeAutocomplete).toBeUndefined();
    });

    test("exposes fixSearchAutocompletePosition as a global function", () => {
        require("../jquery-setup");

        expect(typeof window.fixSearchAutocompletePosition).toBe("function");
    });

    test("applies the position fix and reports success when the widget exists", () => {
        const originalRenderMenu = jest.fn();

        mockInstance._renderMenu = originalRenderMenu;

        require("../jquery-setup");

        const applied = window.fixSearchAutocompletePosition();

        expect(applied).toBe(true);

        expect(mockSearch.autocomplete).toHaveBeenCalledWith("instance");

        const wrappedRenderMenu = mockInstance._renderMenu;

        const ul = [mockDropdown];
        const items = [];

        wrappedRenderMenu.call(mockInstance, ul, items);

        expect(originalRenderMenu).toHaveBeenCalledWith(ul, items);

        jest.advanceTimersByTime(0);

        expect(mockDropdown.style.position).toBe("fixed");
        expect(mockDropdown.style.left).toBe("100px");
        expect(mockDropdown.style.top).toBe("202px");
        expect(mockDropdown.style.width).toBe("300px");
    });

    test("returns false without logging when the widget has not been initialised", () => {
        mockSearch.data = jest.fn(() => false);

        require("../jquery-setup");

        expect(window.fixSearchAutocompletePosition()).toBe(false);

        expect(console.error).not.toHaveBeenCalled();
    });

    test("returns false when the search element is missing", () => {
        mockSearch.length = 0;

        require("../jquery-setup");

        expect(window.fixSearchAutocompletePosition()).toBe(false);
    });

    test("returns false when the autocomplete instance is null", () => {
        mockSearch.autocomplete = jest.fn(() => null);

        require("../jquery-setup");

        expect(window.fixSearchAutocompletePosition()).toBe(false);

        expect(mockSearch.autocomplete).toHaveBeenCalledWith("instance");
    });

    test("does not modify dropdown styles when searchInput is null", () => {
        document.querySelector = jest.fn(() => null);

        const originalRenderMenu = jest.fn();

        mockInstance._renderMenu = originalRenderMenu;

        require("../jquery-setup");

        window.fixSearchAutocompletePosition();

        const wrappedRenderMenu = mockInstance._renderMenu;

        const ul = [mockDropdown];
        const items = [];

        wrappedRenderMenu.call(mockInstance, ul, items);

        jest.advanceTimersByTime(0);

        expect(mockDropdown.style.position).toBeUndefined();
        expect(mockDropdown.style.left).toBeUndefined();
        expect(mockDropdown.style.top).toBeUndefined();
        expect(mockDropdown.style.width).toBeUndefined();
    });

    test("calls original _renderMenu before applying dropdown positioning", () => {
        const originalRenderMenu = jest.fn();

        mockInstance._renderMenu = originalRenderMenu;

        require("../jquery-setup");

        window.fixSearchAutocompletePosition();

        const wrappedRenderMenu = mockInstance._renderMenu;

        const ul = [mockDropdown];
        const items = ["item"];

        wrappedRenderMenu.call(mockInstance, ul, items);

        expect(originalRenderMenu).toHaveBeenCalledWith(ul, items);
    });

    test("is idempotent: a second call does not re-wrap _renderMenu", () => {
        const originalRenderMenu = jest.fn();

        mockInstance._renderMenu = originalRenderMenu;

        require("../jquery-setup");

        expect(window.fixSearchAutocompletePosition()).toBe(true);

        const wrappedRenderMenu = mockInstance._renderMenu;

        expect(window.fixSearchAutocompletePosition()).toBe(false);

        expect(mockInstance._renderMenu).toBe(wrappedRenderMenu);

        const ul = [mockDropdown];
        const items = [];

        wrappedRenderMenu.call(mockInstance, ul, items);

        expect(originalRenderMenu).toHaveBeenCalledTimes(1);
    });
    describe("Materialize tooltip re-initialisation guard", () => {
        /**
         * Builds a stand-in for a jQuery set of tooltipped elements.
         * @param {HTMLElement[]} elements - The elements in the set.
         * @returns {object} An object exposing the subset of the jQuery API the shim uses.
         */
        const asSet = elements => ({
            each(callback) {
                elements.forEach(element => callback.call(element));
                return this;
            }
        });

        /**
         * Creates a tooltipped element together with its tooltip node.
         * @param {string} id - The tooltip node's id.
         * @returns {{origin: HTMLElement, tooltip: HTMLElement}} The pair.
         */
        const makeTooltipped = id => {
            const origin = document.createElement("a");
            origin.setAttribute("data-tooltip-id", id);

            const tooltip = document.createElement("div");
            tooltip.className = "material-tooltip";
            tooltip.id = id;

            document.body.appendChild(origin);
            document.body.appendChild(tooltip);

            return { origin, tooltip };
        };

        test("detaches the live tooltip node before Materialize re-initialises", () => {
            require("../jquery-setup");

            const { origin, tooltip } = makeTooltipped("tip-1");

            jQuery.fn.tooltip.call(asSet([origin]), { html: true, delay: 100 });

            expect(document.body.contains(tooltip)).toBe(false);
        });

        test("delegates to the original plugin with the same arguments and context", () => {
            const original = global.jQuery.fn.tooltip;

            require("../jquery-setup");

            const { origin } = makeTooltipped("tip-2");
            const set = asSet([origin]);
            const options = { html: true, delay: 100 };

            jQuery.fn.tooltip.call(set, options);

            expect(original).toHaveBeenCalledTimes(1);
            expect(original).toHaveBeenCalledWith(options);
            expect(original.mock.instances[0]).toBe(set);
        });

        test('passes the "remove" command through untouched', () => {
            const original = global.jQuery.fn.tooltip;

            require("../jquery-setup");

            const { origin, tooltip } = makeTooltipped("tip-3");

            jQuery.fn.tooltip.call(asSet([origin]), "remove");

            expect(document.body.contains(tooltip)).toBe(true);
            expect(original).toHaveBeenCalledWith("remove");
        });

        test("tolerates elements that have no tooltip node yet", () => {
            require("../jquery-setup");

            const origin = document.createElement("a");
            document.body.appendChild(origin);

            expect(() => jQuery.fn.tooltip.call(asSet([origin]), {})).not.toThrow();
        });
    });

    describe("real jQuery UI 1.14+ integration", () => {
        let savedJQuery;
        let savedDollar;
        let realJQuery;
        let preBridgePlugin;

        beforeEach(() => {
            savedJQuery = global.jQuery;
            savedDollar = global.$;
            preBridgePlugin = jest.fn();
            // Undo the outer mock assigned on document so real jQuery selectors work.
            delete document.querySelector;
            document.body.innerHTML = '<input id="search" />';

            jest.isolateModules(() => {
                realJQuery = require("jquery");
                global.jQuery = realJQuery;
                global.$ = realJQuery;
                realJQuery.fn.tooltip = jest.fn();
                require("jquery-ui/dist/jquery-ui");
                // Simulate Materialize defining $.fn.autocomplete before jquery-setup runs.
                realJQuery.fn.autocomplete = preBridgePlugin;
                require("../jquery-setup");
            });

            const searchInput = document.getElementById("search");
            searchInput.getBoundingClientRect = () => ({
                left: 50,
                bottom: 120,
                width: 240
            });
        });

        afterEach(() => {
            try {
                const $search = realJQuery && realJQuery("#search");
                if ($search && $search.data("ui-autocomplete")) {
                    $search.autocomplete("destroy");
                }
            } catch {
                // Ignore if widget was never initialised.
            }
            document.body.innerHTML = "";
            global.jQuery = savedJQuery;
            global.$ = savedDollar;
        });

        test("loads jQuery UI >= 1.14 and bridges autocomplete with Materialize", () => {
            const [major, minor] = String(realJQuery.ui.version || "0.0")
                .split(".")
                .map(Number);
            expect(major > 1 || (major === 1 && minor >= 14)).toBe(true);

            jest.runAllTimers();

            expect(realJQuery.fn.materializeAutocomplete).toBe(preBridgePlugin);
            expect(typeof realJQuery.fn.autocomplete).toBe("function");
            expect(realJQuery.fn.autocomplete).not.toBe(preBridgePlugin);
        });

        test("initialises search autocomplete, positions menu, and destroys cleanly", () => {
            jest.runAllTimers();
            const $search = realJQuery("#search");
            $search.autocomplete({
                source: ["note value", "forward"],
                appendTo: "body",
                minLength: 0
            });

            expect(window.fixSearchAutocompletePosition()).toBe(true);
            expect(window.fixSearchAutocompletePosition()).toBe(false);

            $search.autocomplete("search", "note");
            jest.advanceTimersByTime(0);

            const menu = document.querySelector("ul.ui-autocomplete");
            expect(menu).not.toBeNull();
            expect(menu.textContent).toContain("note value");
            expect(menu.style.position).toBe("fixed");
            expect(menu.style.left).toBe("50px");
            expect(menu.style.top).toBe("122px");
            expect(menu.style.width).toBe("240px");

            $search.autocomplete("close");
            $search.autocomplete("destroy");
            expect($search.data("ui-autocomplete")).toBeUndefined();
        });
    });
});
