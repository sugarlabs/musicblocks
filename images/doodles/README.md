# Music Blocks Doodles

Small, CSS-animated SVG doodles inspired by Google Doodles. They sit on top
of the app as a separate layer; the splash video, the logo and the rest of
the page are never changed.

There are two kinds:

- **Occasions** change the MUSIC BLOCKS lettering **and** dress up the cat
  (splash and toolbar logo).
- **Seasons** change only the lettering. The cat stays as it is.

An occasion always wins over the season it falls in.

| Doodle          | Kind     | Dates (every year) | Lettering                                                                | Cat                   |
| --------------- | -------- | ------------------ | ------------------------------------------------------------------------ | --------------------- |
| `new-year`      | occasion | 31 Dec – 2 Jan     | gold and purple balloon letters, O is a clock, fireworks, confetti       | party hat, sunglasses |
| `christmas`     | occasion | 24 – 26 Dec        | snowy wooden letters, U is a piano, I a guitar, O a bauble, candy-cane S | Santa hat             |
| `pi-day`        | occasion | 14 Mar             | graph-paper letters, I is π, O is a pie, digits of π along the arc       | round glasses         |
| `music-day`     | occasion | 21 Jun             | cream letters on a music staff, U is a sax, I a note, O a drum           | headphones            |
| `childrens-day` | occasion | 20 Nov             | toy blocks, I is a crayon, O is a beach ball                             | propeller cap         |
| `winter`        | season   | 1 Dec – end of Feb | icy letters with snow and icicles, O is a snowflake                      | unchanged             |
| `summer`        | season   | 1 Mar – 31 May     | sunny letters, I is an ice cream, O is the sun                           | unchanged             |
| `rainy`         | season   | 1 Jun – 30 Sep     | wet blue letters dripping, O is an umbrella, rain clouds                 | unchanged             |
| `autumn`        | season   | 1 Oct – 30 Nov     | autumn-coloured letters, O is a leaf, leaves falling                     | unchanged             |

## Try one

Open Music Blocks with `?doodle=<id>`, for example `?doodle=christmas`.
`?doodle=off` hides them. `localStorage.setItem("mbDoodles", "off")` hides
them for good on that browser, and `"occasions"` keeps the big days but
skips the seasons.

## How the letters animate

The MUSIC BLOCKS letters are part of the splash video, so they can't move by
themselves. Each `splash.svg` starts with an `<use href="#er">` "eraser":
a shape traced from the video that paints over the old letters with the
page white and the circle's blue-grey. The doodle then draws its own letters
in the same arc, and each letter is animated on its own.

The cat and the blocks are untouched, and because the eraser lines up with
the video exactly, nobody sees the swap.

To make a new lettered doodle, copy the `<defs><path id="er" …>` block and
the two `<use href="#er" …>` lines from any existing `splash.svg`.

## Add one

1. Make a folder here named after the doodle, e.g. `pi-day/`.
2. Add one or both files:
    - `splash.svg` uses `viewBox="0 0 3338 1442"`, the same size as
      `loading-animation.webm`, so anything you draw lines up with the
      sleeping cat and the MUSIC BLOCKS letters.
    - `logo.svg` uses `viewBox="0 0 34.131249 14.552089"`, the same as
      `images/logo.svg`.
3. Add one line to `DOODLES` in `js/utils/doodle-loader.js`. Put occasions
   above the seasons, and give seasons `season: true` and no logo:
   `{ id: "holi", from: "03-25", to: "03-25", splash: true, logo: true }`.
4. Check it with `?doodle=holi`.

## Rules for the artwork

- Plain SVG with a `<style>` block for animation. No `<script>`, no
  external images or fonts (they are blocked anyway, because SVGs are
  shown with `<img>`). Text must be converted to paths.
- Animate only `transform` and `opacity`, so the browser can run it on the
  GPU without slowing the app.
- Keep each file under 40 KB.
- Include this so people who prefer less motion get a still picture:
  `@media (prefers-reduced-motion: reduce){*{animation:none!important}}`
- Leave the background transparent. Only draw what you are adding.

## Why it needs no upkeep

- Dates repeat yearly, so there is nothing to update each year.
- Nothing is downloaded on normal days. On a doodle day, the CSS and the
  SVGs are fetched without blocking anything and cached by the service
  worker; the app never waits for them.
- If a file fails to load, nothing is shown and the app looks as usual.
- If the splash video or `images/logo.svg` is replaced, the matching layer
  turns itself off instead of drawing in the wrong place.

## Credits

Letter shapes come from Fredoka (SIL Open Font License 1.1) and Luckiest Guy
by Astigmatic (Apache License 2.0), converted to paths.
