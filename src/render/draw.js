// Low-level drawing helpers used by every widget. They work on any object with the jsPDF
// drawing API — a real jsPDF document, or the canvas stand-in used for the live preview.

import { MONTHS, MONTHS_ABBR, DAYS_FULL, pad2, weekNumber } from '../core/calendar.js';

/** Resolve a template colour name (e.g. "ink") to a hex value; hex values pass through. */
export function colorOf(env, c) {
  return (env.template.colors && env.template.colors[c]) || c;
}

/**
 * Draw letter-spaced text. jsPDF's own centre/right alignment ignores letter spacing, so the
 * visible width (glyphs plus the gaps between them) is measured and the text placed left-aligned.
 */
export function drawText(env, str, x, y, size, { color = 'ink', charSpace = 1, align = 'left' } = {}) {
  const { doc } = env;
  str = String(str);
  doc.setFont(env.fontName, 'bold');
  doc.setFontSize(size);
  doc.setTextColor(colorOf(env, color));
  let drawX = x;
  if (align !== 'left') {
    const w = doc.getTextWidth(str) + charSpace * Math.max(0, str.length - 1);
    drawX = align === 'center' ? x - w / 2 : x - w;
  }
  doc.text(str, drawX, y, { charSpace });
}

/** Filled arrowhead centred on (cx, cy), pointing 'left' or 'right'. */
export function drawTriangle(env, cx, cy, size, dir, color = 'ink') {
  const { doc } = env;
  const s = size;
  doc.setFillColor(colorOf(env, color));
  if (dir === 'left') doc.triangle(cx + s / 2, cy - s * 0.6, cx + s / 2, cy + s * 0.6, cx - s / 2, cy, 'F');
  else doc.triangle(cx - s / 2, cy - s * 0.6, cx - s / 2, cy + s * 0.6, cx + s / 2, cy, 'F');
}

/** Internal link to a page; a missing target (null/undefined/0) leaves the area unlinked. */
export function drawLink(env, x, y, w, h, pageNumber) {
  if (pageNumber) env.doc.link(x, y, w, h, { pageNumber });
}

/** Mirror an alignment for left-handed layouts. */
export const flipAlign = a => (a === 'left' ? 'right' : a === 'right' ? 'left' : a);

/**
 * Replace {tokens} in template text with values for the current page:
 * {name} {year} {month} {monthAbbr} {weekday} {dd} {week}
 */
export function fillTokens(text, env, page) {
  const m = page.date ? page.date.getMonth() : page.month;
  const values = {
    name: env.options.name,
    year: String(env.options.year),
    month: m != null ? MONTHS[m] : '',
    monthAbbr: m != null ? MONTHS_ABBR[m] : '',
    weekday: page.date ? DAYS_FULL[page.date.getDay()] : '',
    dd: page.date ? pad2(page.date.getDate()) : '',
    week: page.date ? pad2(weekNumber(page.date, env.options.weekStart)) : ''
  };
  return String(text).replace(/\{(\w+)\}/g, (all, k) => (k in values ? values[k] : all));
}
