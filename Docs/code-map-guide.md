# Code Map — Action Call-Graph and Recursion Visualizer Guide

Code Map is an interactive call-graph visualizer built into Music Blocks that inspects your workspace blocks without modifying or executing your project. It helps you understand how `Start`, `Drum`, and widget stacks invoke `Action` definitions, spot accidental direct or indirect recursion, and detect missing or dynamic calls.

---

## Opening Code Map (Toolbar Location)

The **Code Map** button lives in the **Inspection group** of the Auxiliary Toolbar alongside **Display Statistics** (`📊`) and **JavaScript Editor** (`<>`). Because the Inspection group is an **Advanced Mode** feature, the button is hidden in Beginner Mode until you switch to Advanced Mode:

1. Click the **Auxiliary Menu** hamburger button (`≡`) at the far right of the top main toolbar to open the secondary toolbar row.
2. Click the **Switch to Advanced Mode** outline-star button (`☆`) near the right end of the Auxiliary Toolbar (if Music Blocks is currently in Beginner Mode). The Inspection group appears on the Auxiliary Toolbar.
3. Click the **Code Map** branching-tree icon (`#codeMapIcon`) at the right end of the **Inspection group** (immediately to the right of **JavaScript Editor** `<>`).

![Code Map button highlighted in the Auxiliary Toolbar Inspection group](./documentation/codemap-toolbar.png "Code Map button in Auxiliary Toolbar (Advanced Mode)")

> **Tip:** Clicking the **Code Map** button when the widget is already open refreshes the graph from the current workspace and brings the existing Code Map window to the front instead of opening duplicate windows.

---

## Inside the Code Map Window

![Open Code Map widget displaying workspace action dependencies](./documentation/codemap-widget.png "Open Code Map widget window")

- **Filter actions...**: Type in the search box at the top-left to highlight matching nodes; non-matching nodes dim to `0.2` opacity until the filter is cleared.
- **Summary Badge**: Shows total Actions, total Calls, the count of Actions participating in recursive cycles (`⚠️ <n> Recursive`, in alert styling), and any `Missing` targets.
- **Refresh (`↻`)**: Re-analyzes the workspace blocks and re-fits the graph after you edit blocks.
- **Fit to View (`⤢`)**: Automatically scales (between `0.05×` and `1.2×`) and centers the currently rendered graph inside the viewport; very large graphs may still require panning at the minimum `0.05×` zoom level.
- **Pan & Zoom**: Drag empty SVG background space to pan, or scroll the mouse wheel to zoom toward the cursor.
- **Multi-caller Badge**: A blue numeric badge on the top-right corner of a node indicates the total number of incoming call sites (`calledByCount > 1`), including repeated calls from the same caller stack.

---

## Block-to-Graph Color Mapping

Code Map derives its node palette directly from Music Blocks' active theme (`window.platformColor.paletteColors` across Light, Dark, and High-Contrast themes) so every graph node visually matches the corresponding block category in the workspace:

![Side-by-side comparison of Music Blocks workspace blocks and matching Code Map node colors](./documentation/codemap-workspace-colors.png "Workspace blocks compared to Code Map node colors")

| Node Type / State              | Icon Prefix | Light Theme Fill / Border             | Dark Theme Fill / Border              | High-Contrast Fill / Border           | Meaning & Block Category Correspondence                                                                                       |
| ------------------------------ | ----------- | ------------------------------------- | ------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Start Root**                 | `▶`         | `#F3C800` / `#DAAF30`                 | `#FF8F00` / `#FF6F00`                 | `#FFFF00` / `#CCCC00`                 | Matches Music Blocks `action` (`yellowAction`) palette used by `Start` blocks                                                 |
| **Drum Root**                  | `▶`         | `#3EDCDD` / `#1DBCBD`                 | `#00838F` / `#005662`                 | `#00FFFF` / `#00CCCC`                 | Matches Music Blocks `drum` (`cyan`) palette for `Start Drum` (`start` + `set drum`) stacks                                   |
| **Status / Oscilloscope Root** | `▶`         | `#7CD622` / `#57AD02`                 | `#2E7D32` / `#1B5E20`                 | `#00FF00` / `#00CC00`                 | Matches Music Blocks `widgets` (`green`) palette for `Status` / `Oscilloscope` roots                                          |
| **Action Definition**          | —           | `#F3C800` / `#DAAF30`                 | `#FF8F00` / `#FF6F00`                 | `#FFFF00` / `#CCCC00`                 | Matches Music Blocks `action` (`yellowAction`) normal fill used by `action` definition blocks                                 |
| **Recursive Action**           | `↻`         | Action fill + dashed `#dc2626` border | Action fill + dashed `#ef4444` border | Action fill + dashed `#ff0000` border | Preserves `Action` yellow fill; marks cycles using crimson dashed outline, `↻` icon, crimson dashed arrows, and warning badge |
| **Missing Action**             | `?`         | `#E5E7EB` / dashed `#6B7280`          | `#374151` / dashed `#9CA3AF`          | `#000000` / dashed `#FFFFFF`          | Neutral disconnected style indicating an unresolved call target with no matching `action` definition                          |
| **Dynamic Call**               | `~`         | `#F3E8FF` / dashed `#9333EA`          | `#4C1D95` / dashed `#C084FC`          | `#FFD1FF` / dashed `#FF29FF`          | Call whose target is computed dynamically (e.g., via a `box` variable or expression)                                          |

> Switching Music Blocks themes (Light, Dark, or High-Contrast) while Code Map is open automatically updates node colors and preserves accessible text contrast.

---

## Recursion, Missing, and Dynamic Calls

### Recursive Calls

Code Map runs Tarjan's Strongly Connected Components (SCC) algorithm on the Action subgraph to identify both **direct recursion** (`A -> A`) and **mutual / indirect recursion** (`spiral -> step -> spiral`):

![Code Map highlighting mutual recursion between spiral and step Actions](./documentation/codemap-recursion.png "Mutual recursion visualization in Code Map")

- Recursive nodes retain their **Action** category fill so they are still recognizable as Action definitions, while gaining a **crimson dashed border** (`3px`) and a **`↻`** prefix.
- Back-edges inside cycles render with **crimson dashed paths** and crimson arrowheads.
- The top-right summary badge highlights `⚠️ <count> Recursive` so cycles are immediately visible.

### Missing & Dynamic Calls

- **Missing Action (`? name (missing)`)**: Shown in neutral gray with a dashed border when a call block references an Action name that is not defined in the workspace. Because no definition block exists for missing targets, clicking them does not jump to a workspace block.
- **Dynamic Call (`~ Dynamic Call`)**: Shown in violet with a dashed border when a `do` or `calc` block resolves its target through a variable (`box`) or expression rather than a literal name; clicking it focuses the call block itself.

---

## Click-to-Focus Navigation

Clicking any workspace-backed node—or focusing it with `Tab` and pressing `Enter` or `Space`—does three things:

1. Applies an active highlight border (`.codemap-node-selected`) to that node in the Code Map SVG.
2. Centers the Music Blocks canvas viewport on the corresponding `start`, `drum`, `status`, `oscilloscope`, `action`, or dynamic call block.
3. Pulses a temporary visual highlight on that block in the workspace for `1.5` seconds.
