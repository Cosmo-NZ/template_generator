# Planner Template Generator

Generates a personalised, fully hyperlinked PDF planner, like the [Daily Planner](https://github.com/Cosmo-NZ/Daily_Planner), except that every page's layout lives in a **JSON template** instead of being hard-coded. One renderer turns any template into the PDF, and the same renderer draws the live preview.

It ships one template, `templates/classic.json`, which reproduces the original Daily Planner layout (with slightly darker grey text for readability), six colour themes, and a visual editor for designing your own Daily Plan page.

## Running it

Open the live version at https://cosmo-nz.github.io/template_generator/. Nothing to install: it runs in your browser, and your settings and custom layout stay in that browser.

To run it yourself, it's a static site with no build step. Serve the folder over HTTP (browsers won't load ES modules from `file://`):

```bash
python3 scripts/serve.py
```

This is a small wrapper around Python's built-in server that tells the browser to check for changed files on every request, so edits show up on a normal reload. (Plain `python3 -m http.server` works too, but browsers may keep using old copies of changed files until you force-reload.)

Then open http://localhost:5507/.

Everything you set in the generator is remembered in this browser as you go: the name, year, week start, font, theme, schedule, notes pages, cover, layout, file name, holidays and which page is previewed. So nothing is lost when you pop over to the layout editor and back, or close the page. **Reset settings to defaults**, under the Generate PDF card, starts afresh and offers **Undo** until you change something. It doesn't touch your saved custom layout.

## Saving the PDF

The **File name** box above Generate PDF suggests a name from the planner's name and year (for example `Planner-Name-Here-2026-daily-planner`) and follows them until you type your own. Clear the box to go back to the suggestion.

- **Chrome, Edge and other Chromium browsers:** Generate PDF first opens your system's Save dialog, where you choose the folder and can change the name again. The planner is built after you choose, and cancelling the dialog builds nothing.
- **Safari and Firefox** don't let web pages open a Save dialog, so the PDF downloads under your chosen name to the browser's downloads folder. To choose a folder each time, turn on "Ask where to save each file" (or the equivalent) in the browser's settings.

## Layout editor

`editor.html` (the generator's **Edit layout** button, next to the Layout menu) lets you design the Daily Plan page visually. The page's navigation header stays fixed; everything below it is a 12-column × 24-row grid of blocks.

- **Add** a block by dragging it from the Blocks list onto the page, or click it to drop it in the first free space. If it doesn't fit where you drop it, it shrinks to fit.
- **Move** a block by dragging it; **resize** it with the handle at its bottom-right corner. Blocks snap to the grid and can't overlap.
- **Keyboard:** select a block, then use the arrow keys to move it, Shift + arrows to resize it, Delete to remove it, and Ctrl/⌘ Z to undo (Shift to redo).
- **Settings:** each block has a title (leave it empty for none), title and line colours, and settings for its type. Colours are chosen by role (Text, Lines, Accent…), so they follow whichever colour theme you pick.
- **See the page as it will print:** any page shape, colour theme and month-tab position, with or without the week number, and right- or left-handed. These settings are shared with the generator, so the editor opens the way the generator is set, and changes here carry back.
- **Edit in either hand.** Left-handed, the columns are mirrored and you edit what you see; the layout is still stored once and mirrors for the other hand.
- Your layout **saves in this browser** as you go. **Export** downloads it as a JSON file; **Import** loads one. **Reset to classic** starts over, and can be undone.

The generator's Layout menu then offers "My layout" alongside "Classic".

## Navigation options

- **Month tabs** can go along the top (the default), along the bottom, or down the left or right side. On the sides they become a column of tall tabs inside the page margin. When the tabs leave the top, the rest of the page moves up into the space; custom layouts follow automatically.
- **Week number:** optionally shows "WEEK 07" beside the week arrows on Daily Plan and Notes pages. With a Monday start it uses ISO 8601 week numbers (so 1 January can be in week 52 or 53 of the previous year); with a Sunday start, week 1 is the week containing 1 January.

## Public holidays

The generator's **Public Holidays** card marks a country's public holidays in the planner. Choose a country (204 are available) and, where the country has regional holidays, a region; the status line says how many were found. Your choice is remembered in this browser.

- **Day pages:** a tinted label with the holiday's name sits under the day's title (it moves to the right with the title for left-handed users).
- **Week strip:** a dot under any holiday in the week, so you can see it coming.
- **Month calendars:** holiday dates are tinted, with the name written in the box (wrapped, and shortened with "…" if it's very long).

Holidays come from [Nager.Date](https://date.nager.at), a free, open-source service that web pages are allowed to read. Only the country and year are sent. They're looked up when you choose a country (and again if you change the year) and written into the PDF; the PDF never looks anything up. Only days off are kept: public and bank holidays, already moved to the day they're observed when they fall on a weekend (New Zealand's Mondayisation, for example). Observances, optional days and school-only days are left out.

The **Region** list offers three kinds of choice:
- **Nationwide holidays only.**
- **Nationwide + one region.** Choose a region, such as Wellington or Western Australia.
- **Nationwide + all regions.** Shows every holiday in the country, for a planner that's shared or used across regions. Each regional day says where it applies:
  - "Labour Day (WA)" for one state.
  - "Anzac Day (ACT, NSW, WA)" for a few.
  - "Easter Sunday (not TAS)" when most regions have it.
  - "Good Friday (10 states)" when the list would be long.
  - No tag when the name already says where it applies, as with Wellington Anniversary Day.

  Several regional days can fall on the same date (Australia has four on 9 March 2026). The day page lists them all. A calendar box shows as many as fit, then "…".

New Zealand's regions have readable names, and Canterbury is split into North & Central and South Canterbury, because Nager.Date lists both anniversary days under one region code. If the lookup fails (for example, offline), the planner is still made without holidays and says why.

## Colour themes

Six themes, chosen in the generator's **Colour Theme** menu (the editor previews in the same theme):

| Theme | Feel |
|---|---|
| Navy | The original look (default) |
| Sage | Calm and natural |
| Blush | Soft and warm |
| Lavender | Gentle and creative |
| Terracotta | Earthy and cosy |
| Charcoal | Pure greys, sharpest on black-and-white e-ink |

On a black-and-white e-ink screen the tinted themes all show as similar greys; their hues appear on colour e-ink, iPads and Android tablets. Charcoal is built for greyscale screens.

Templates refer to colours by role (`ink`, `muted`, `faint`, `rule`, `highlight`, `tab`, `coverBg`, `accent`, `paper`), so a theme is just a value for each role, defined in `src/core/themes.js`. Every theme keeps main text at 7:1 contrast or more against the page and highlights, and secondary text at 4.5:1 or more, including on the pale tab and cover tints. Navy is the original palette with its secondary text darkened from `#6b7488` to `#5f687f` to meet that.

## Tests

```bash
npm install
npm test
```

The test suite builds a full year of planner with both the original single-file planner (`tests/reference/planner-v1.html`) and the template renderer, for five settings combinations that cover both hands, both week starts, all page shapes, all fonts, 1–3 notes pages, a leap year and edge-case schedules. It records everything each one draws (every line, box, text and link, with its position, colour, line width, dash and font settings) and checks they match page by page. The one deliberate difference, Navy's darker secondary text, is translated back before comparing, so everything else must match exactly.

`tests/grid.test.js` covers the layout grid: geometry, mirroring, the editing rules (collisions, moving, resizing, finding and fitting space), template validation, and rendering every block type in every page shape and hand.

`tests/themes.test.js` checks that Navy matches the original palette, every theme defines every role, contrast stays readable, and every colour drawn in a PDF comes from the chosen theme (including custom layouts).

`tests/holidays.test.js` checks the holiday data with saved copies of real New Zealand, Australian and US responses (which days are kept, Mondayised dates, regions and split Canterbury, how regional days are tagged for "all regions", lookups and errors), and the drawing: the label sits between the title and the week strip and mirrors for left-handed users, the week-strip dot and calendar names land on the right days, long names fit their box in every font, and with no holidays every page draws exactly as before.

The cover title is the one place the renderer goes further than the original: a name too wide for the page wraps instead of running off the edge. The equivalence test compares the cover title on its own (same words, and identical whenever it fits on one line) and everything else exactly. `tests/cover.test.js` checks that short names are unchanged, long names wrap upwards inside the margins and stay centred in every font and page shape, a single very long word shrinks to fit, and an endless name stops at three lines with "…".

`tests/navigation.test.js` checks each month-tab position (the tabs fill their own strip with nothing else in it, content keeps clear, links still go to the month pages), known week numbers, and that the week label never touches the day title in any font or hand.

## How it fits together

```
index.html                 settings form + preview
editor.html                Daily Plan layout editor
styles/                    app.css (shared), editor.css
src/core/                  no drawing here
  calendar.js              month/day names, date helpers
  holidays.js              public holidays: lookup (Nager.Date), filtering, regions
  settings.js              page shapes, fonts, default options
  themes.js                colour themes and role names
  pagePlan.js              page order and numbers: cover, month calendars, day pages
  blocks.js                block types: palette entries, sizes, settings, defaults
  gridModel.js             grid editing rules and template validation
src/render/                draws a template
  buildPlanner.js          whole PDF: page size, font embedding, every page
  renderPage.js            one page: expands parts, positions and draws each element
  layout.js                turns an element's frame into coordinates (shapes, mirroring)
  grid.js                  where each grid block sits on the page
  targets.js               named link targets → page numbers
  draw.js                  text, arrows, links, {token} substitution
  canvasDoc.js             canvas stand-in for jsPDF, used by the previews
  widgets/                 one function per element type; grid.js draws the blocks
src/app/                   generator glue: form, preview, fonts, saved layout
src/editor/main.js         the layout editor
templates/classic.json     the original layout as data
assets/fonts/              PDF fonts (latin-subset bold TTF) and UI fonts
vendor/jspdf.umd.min.js    jsPDF 4.2.1
tests/                     equivalence test against the original planner
```

## Template format

A template has page settings, a colour palette, optional shared `parts`, and an element list for each page type.

```jsonc
{
  "schema": 1,
  "name": "Classic",
  "page": { "width": 540, "designHeight": 720 },   // points; height comes from the page shape
  "colors": { "ink": "#212a52", "rule": "#c5cdd9" /* … */ },
  "parts": { "dayHeader": [ /* elements */ ] },
  "pages": {
    "cover":    [ /* elements */ ],
    "month":    [ /* elements */ ],
    "dayPlan":  [ { "include": "dayHeader" }, /* elements */ ],
    "dayNotes": [ { "include": "dayHeader" }, /* elements */ ]
  }
}
```

Elements are drawn in order, so later ones sit on top. Each element has a `type`, a `frame`, and settings for that type. Colours can be a palette name or a hex value.

### Frames

All measurements are in points (1/72 inch) from the top-left of the page.

| Field | Meaning |
|---|---|
| `x`, `y`, `w`, `h` | Position and size. Text uses `y` as its baseline. |
| `y: { "below": "id", "offset": n }` | `n` points below an earlier element's bottom edge (give that element an `id`). |
| `y: { "fromBottom": n }` | `n` points above the bottom of the page. |
| `bottom: n` | Stretch down to `n` points above the bottom of the page. |
| `anchor: "center"` | Keep a numeric `y` vertically centred when the page is taller than `designHeight`. |

Element setting `"when": "<option>"` draws the element only when that option is on (the week label uses `"when": "weekNumber"`).

Element setting `"mirror": true` flips the element to the other side of the page for left-handed users. A text element with a width keeps its alignment inside its mirrored box; one without a width flips left/right alignment.

### Text tokens

Text can include `{name}`, `{year}`, `{month}`, `{monthAbbr}`, `{weekday}`, `{dd}` and `{week}`, filled in for each page.

### Element types

| Type | Draws | Main settings |
|---|---|---|
| `rect` | Box | `fill`, `stroke`, `lineWidth`, `radius` |
| `line` | Line from (x, y) to (x + w, y + h) | `color`, `lineWidth` |
| `text` | Text, on one line unless it's too wide (see below) | `text`, `size`, `color`, `charSpace`, `align`, `uppercase`, `maxWidth`, `maxLines`, `lineHeight`, `grow`, `minSize` |
| `heading` | Label with a rule under it | `label`, `size`, `ruleOffset`, `ruleColor`, `ruleWidth` |
| `monthTabs` | 12 month tabs linking to the month calendars (placed by the Month Tabs option) | `fill`, `activeFill`, `textColor`, `activeTextColor`, `labelSize`, `gap`, `sideWidth`, `sideInset` |
| `navButtons` | ◀ ▶ buttons | `prev`, `next` (link targets), `buttonWidth`, `gap` |
| `weekStrip` | The week's 7 days, linking to each, with a dot under public holidays | `cellWidth`, `cellHeight`, `gap`, `holidayDotY`, `holidayDotRadius` |
| `holidayLabel` | The day's public holiday names in a tinted label (nothing on other days) | `fill`, `color`, `size`, `padX`, `maxWidth`, `align` |
| `pageToggle` | Daily Plan ⇄ Daily Notes button | `label`, `labelX`, `arrow`, `arrowX`, `target` |
| `notesTabs` | Numbered tabs for each Daily Notes page | `align`, `tabWidth`, `tabHeight` |
| `monthButtons` | 12 month buttons (the cover grid) | `columns`, `buttonWidth`, `buttonHeight`, `gapX`, `gapY` |
| `taskList` | Checkbox rows down to the frame's bottom, each box centred in its row | `rowHeight`, `boxSize`, `lineInset` |
| `schedule` | Timed rows for the chosen hours | `labelSize`, `halfLineInset`, `guides`, `dash` |
| `ruledLines` | Writing lines down to the frame's bottom | `spacing`, `color`, `lineWidth` |
| `monthCalendar` | Month grid, each date linking to its day; public holidays tinted and named | `gap`, `cellHeight`, `scaleWithPage`, `weekendFill`, `holidayFill`, `holidaySize`, `holidayMaxLines` |
| `grid` | A layout grid of content blocks (what the editor edits) | `columns`, `rows`, `gap`, `rowGap`, `blocks` |

A `text` element with `maxWidth` wraps at spaces when it's wider than that, up to `maxLines` lines (default 2) spaced `lineHeight` apart (default 1.2 × `size`). `"grow": "up"` keeps the last line on the frame's `y` and adds lines above it, so nothing below moves; the default, `"down"`, adds them below. If it still doesn't fit (say, one very long word), the size steps down towards `minSize` (default 60% of `size`), and as a last resort the final line ends in "…". The cover's planner name uses this.

Link targets for `navButtons` and `pageToggle`: `prevWeek`, `nextWeek`, `prevMonth`, `nextMonth`, `plan`, `notes`, `cover`.

### Grid blocks

A `grid` divides its frame into `columns` × `rows` cells, with `gap` points between columns and `rowGap` between rows. Rows are proportional, so a layout fills any page shape. With `"mirror": true`, left-handed users get the columns mirrored.

Each block has `kind`, `col`, `row`, `colSpan`, `rowSpan` (in cells, counting from 0), an optional `id`, and its settings:

| Kind | Draws | Settings (all blocks also have `title`, `titleColor`, `lineColor`) |
|---|---|---|
| `checklist` | Rows with tick boxes | `rowHeight` |
| `schedule` | Timed rows for the planner's hours | `halfLines` |
| `lined` | Writing lines | `spacing` |
| `dotGrid` | Dots | `spacing` |
| `box` | An open box with a label | |
| `numbered` | A short numbered list | `count` |
| `tracker` | Circles or squares to fill in | `count`, `shape` |
| `labelled` | A line for each label | `labels` (comma-separated) |

Defaults, palette sizes and minimum sizes for each kind are in `src/core/blocks.js`.

Each widget's full list of settings and their defaults is documented at the top of its function in `src/render/widgets/`.

## Licence

The generator's own code is released under the [MIT licence](LICENSE). The jsPDF library and the fonts it bundles keep their own licences, listed below.

## Credits

- [jsPDF](https://github.com/parallax/jsPDF) (MIT licence), in `vendor/`
- Fonts in `assets/fonts/`, all under the SIL Open Font License 1.1:
  - PT Sans and PT Serif by ParaType
  - Inter by Rasmus Andersson
  - Atkinson Hyperlegible by the Braille Institute
  - Bitter by Huerta Tipográfica
- Public holiday data from [Nager.Date](https://date.nager.at). Saved copies of a few of its responses are used as test fixtures.
