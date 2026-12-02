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

/** Visible width of letter-spaced text, as drawText draws it. */
export function textWidth(env, str, size, charSpace = 1) {
  const { doc } = env;
  str = String(str);
  doc.setFont(env.fontName, 'bold');
  doc.setFontSize(size);
  return doc.getTextWidth(str) + charSpace * Math.max(0, str.length - 1);
}

// The embedded fonts cover Latin-1 plus common punctuation. Other letters lose their accents
// (ā → a) rather than going missing in the PDF.
const EXTRA_GLYPHS = '…·‘’“”–—•';
export const pdfSafe = s => String(s).normalize('NFC').replace(/[^\u0000-ÿ]/g, ch =>
  EXTRA_GLYPHS.includes(ch) ? ch : ch.normalize('NFD').replace(/[^\u0000-ÿ]/g, ''));

/** `str` with "…" on the end, shortened as needed to fit `maxW`. */
function ellipsize(env, str, size, charSpace, maxW) {
  let s = str.replace(/…$/, '');
  while (s.length > 1 && textWidth(env, s.trimEnd() + '…', size, charSpace) > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}

/** `str`, shortened with "…" if needed to fit `maxW`. */
export function fitText(env, str, size, charSpace, maxW) {
  return textWidth(env, str, size, charSpace) <= maxW ? str : ellipsize(env, str, size, charSpace, maxW);
}

/** Split `str` at spaces into lines no wider than `maxW` (a single word wider than that gets a line to itself). */
export function wrapWords(env, str, size, charSpace, maxW) {
  const lines = [];
  let cur = '';
  for (const word of String(str).split(/\s+/).filter(Boolean)) {
    const next = cur ? cur + ' ' + word : word;
    if (!cur || textWidth(env, next, size, charSpace) <= maxW) cur = next;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Split `str` into lines no wider than `maxW`, at most `maxLines` (the last shortened with "…"). */
export function wrapText(env, str, size, charSpace, maxW, maxLines) {
  const lines = wrapWords(env, str, size, charSpace, maxW);
  const out = lines.slice(0, maxLines).map(l => fitText(env, l, size, charSpace, maxW));
  if (lines.length > maxLines) out[maxLines - 1] = ellipsize(env, out[maxLines - 1], size, charSpace, maxW);
  return out;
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
