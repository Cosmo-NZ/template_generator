# Planner Template Generator

Generates a personalised, fully hyperlinked PDF planner, like the [Daily Planner](https://github.com/Cosmo-NZ/Daily_Planner), except that every page's layout lives in a **JSON template** instead of being hard-coded. One renderer turns any template into the PDF, and the same renderer draws the live preview.

This is the foundation for a visual, drag-and-drop template editor. Today it ships one template, `templates/classic.json`, which reproduces the original Daily Planner exactly.

## Running it

It's a static site with no build step. Serve the folder over HTTP (browsers won't load ES modules from `file://`):

```bash
python3 -m http.server 5507 --bind localhost
```

Then open http://localhost:5507/.

## Tests

```bash
npm install
npm test
```

The test suite builds a full year of planner with both the original single-file planner (`tests/reference/planner-v1.html`) and the template renderer, for five settings combinations that cover both hands, both week starts, all page shapes, all fonts, 1–3 notes pages, a leap year and edge-case schedules. It records everything each one draws (every line, box, text and link, with its position, colour, line width, dash and font settings) and checks they match page by page.

The PDF bytes themselves differ only because the original sets one redundant line width on each Daily Plan page, plus the stream lengths and file offsets that shifts.

## How it fits together

```
index.html                 settings form + preview
styles/app.css
src/core/                  no drawing here
  calendar.js              month/day names, date helpers
  settings.js              page shapes, fonts, default options
  pagePlan.js              page order and numbers: cover, month calendars, day pages
src/render/                draws a template
  buildPlanner.js          whole PDF: page size, font embedding, every page
  renderPage.js            one page: expands parts, positions and draws each element
  layout.js                turns an element's frame into coordinates (shapes, mirroring)
  targets.js               named link targets → page numbers
  draw.js                  text, arrows, links, {token} substitution
  canvasDoc.js             canvas stand-in for jsPDF, used by the preview
  widgets/                 one function per element type
src/app/                   browser glue: form, preview, font loading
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

Element setting `"mirror": true` flips the element to the other side of the page for left-handed users. A text element with a width keeps its alignment inside its mirrored box; one without a width flips left/right alignment.

### Text tokens

Text can include `{name}`, `{year}`, `{month}`, `{monthAbbr}`, `{weekday}` and `{dd}`, filled in for each page.

### Element types

| Type | Draws | Main settings |
|---|---|---|
| `rect` | Box | `fill`, `stroke`, `lineWidth`, `radius` |
| `line` | Line from (x, y) to (x + w, y + h) | `color`, `lineWidth` |
| `text` | One line of text | `text`, `size`, `color`, `charSpace`, `align`, `uppercase` |
| `heading` | Label with a rule under it | `label`, `size`, `ruleOffset`, `ruleColor`, `ruleWidth` |
| `monthTabs` | 12 month tabs linking to the month calendars | `fill`, `activeFill`, `textColor`, `activeTextColor`, `labelSize` |
| `navButtons` | ◀ ▶ buttons | `prev`, `next` (link targets), `buttonWidth`, `gap` |
| `weekStrip` | The week's 7 days, linking to each | `cellWidth`, `cellHeight`, `gap` |
| `pageToggle` | Daily Plan ⇄ Daily Notes button | `label`, `labelX`, `arrow`, `arrowX`, `target` |
| `notesTabs` | Numbered tabs for each Daily Notes page | `align`, `tabWidth`, `tabHeight` |
| `monthButtons` | 12 month buttons (the cover grid) | `columns`, `buttonWidth`, `buttonHeight`, `gapX`, `gapY` |
| `taskList` | Checkbox rows down to the frame's bottom | `rowHeight`, `boxSize`, `lineInset` |
| `schedule` | Timed rows for the chosen hours | `labelSize`, `halfLineInset`, `guides`, `dash` |
| `ruledLines` | Writing lines down to the frame's bottom | `spacing`, `color`, `lineWidth` |
| `monthCalendar` | Month grid, each date linking to its day | `gap`, `cellHeight`, `scaleWithPage`, `weekendFill` |

Link targets for `navButtons` and `pageToggle`: `prevWeek`, `nextWeek`, `prevMonth`, `nextMonth`, `plan`, `notes`, `cover`.

Each widget's full list of settings and their defaults is documented at the top of its function in `src/render/widgets/`.
