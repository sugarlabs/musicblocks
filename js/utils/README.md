# Customize a Music Blocks theme

Music Blocks includes `light`, `dark`, and `highcontrast`. To change the colors
of an existing theme, skip to [Style the theme](#style-the-theme). To add a
fourth theme, follow the steps below. The examples use `custom` as the new
theme ID. Use the same ID in the dropdown, JavaScript, and CSS.

## Add a theme option

1. In [index.html](../../index.html), find `#themedropdown`. Add a list item
   after the high-contrast option. Keep the button role and keyboard focus
   behavior of the other options.

   ```html
   <li>
       <a id="custom" class="tooltipped" data-tooltip="Custom Theme" role="button" tabindex="0">
           <i class="material-icons">palette</i>
       </a>
   </li>
   ```

2. Open [js/toolbar-ui.js](../toolbar-ui.js) and find `Toolbar.init(activity)`.
   [js/toolbar.js](../toolbar.js) is a compatibility shim. In `init`, the
   `_THIS_IS_MUSIC_BLOCKS_` branch assigns one array to `strings` for Music
   Blocks, and the other branch assigns another for Turtle Blocks. Insert
   the new label after `highcontrast` in **both** arrays.

   ```javascript
   ["light", _("Light Mode")],
   ["dark", _("Dark Mode")],
   ["highcontrast", _("High-contrast Mode")],
   ["custom", _("Custom Theme")],
   ```

3. Append `"custom"` to `this.themes` in [js/activity.js](../activity.js)
   and `this._themes` in [js/themebox.js](../themebox.js). Keep all three
   built-in IDs. The resulting list in each file should be
   `["light", "dark", "highcontrast", "custom"]`.

4. In `ThemeBox`, add a handler alongside `highcontrast_onclick()`.

   ```javascript
   custom_onclick() {
       this._theme = "custom";
       this.setPreference();
   }
   ```

   Activity passes its theme list to `Toolbar.renderThemeSelectIcon(themeBox, themes)`
   in [js/toolbar-ui.js](../toolbar-ui.js). That method finds each option by
   ID and calls the matching handler. For example, the option with ID
   `custom` calls `custom_onclick()`.

   `setPreference()` stores the selected ID in `themePreference` and calls
   `applyThemeInstantly()`. The page stays open. On startup, Music Blocks
   uses the saved preference or falls back to the system color scheme.

5. In [planet/js/Planet.js](../../planet/js/Planet.js), add `"custom"` to the
   `themes` array in the `DOMContentLoaded` handler. Planet reads
   `themePreference` and applies the matching class to its document body.

## Style the theme

- **Music Blocks UI** — In [css/tokens.css](../../css/tokens.css), use
  `body.dark` as a model for the color variables in `body.custom`. Follow
  the selectors in [css/themes.css](../../css/themes.css) for changes to
  individual menus, widgets, and other controls.
- **JavaScript colors** — In [js/utils/platformstyle.js](platformstyle.js),
  add a `custom` entry to `SEMANTIC_PALETTE_COLORS` and `platformThemes`.
  Use the existing dark theme as a template and set the new theme’s
  `paletteColors` to `buildPaletteColors("custom")`. This function looks up
  each palette category in the matching semantic color set.
- **Planet UI** — Add matching selectors to
  [planet/css/planetThemes.css](../../planet/css/planetThemes.css).

## Check your changes

Select the new option and check that the toolbar icon, block palettes,
and menus update without a reload. Reload once to check that the choice
persists, then open Planet and check its colors. Switch back to a built-in
theme and verify that the custom body class is removed.
