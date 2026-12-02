// Basic widgets: shapes, text and section headings.
// Every widget has the signature (env, page, el, frame) and may return { bottom } so later
// elements can be positioned below it.

import { colorOf, drawText, fillTokens, flipAlign, textWidth, wrapWords, wrapText, pdfSafe } from '../draw.js';

/** Rectangle, optionally rounded. Props: fill, stroke, lineWidth, radius. */
export function rect(env, page, el, f) {
  const { doc } = env;
  if (el.fill) doc.setFillColor(colorOf(env, el.fill));
  if (el.stroke) { doc.setDrawColor(colorOf(env, el.stroke)); doc.setLineWidth(el.lineWidth ?? 1); }
  const style = el.fill && el.stroke ? 'FD' : el.fill ? 'F' : undefined;
  if (el.radius) doc.roundedRect(f.x, f.y, f.w, f.h, el.radius, el.radius, style);
  else doc.rect(f.x, f.y, f.w, f.h, style);
}

/** Straight line from (x, y) to (x + w, y + h). Props: color, lineWidth. */
export function line(env, page, el, f) {
  const { doc } = env;
  doc.setDrawColor(colorOf(env, el.color ?? 'ink'));
  doc.setLineWidth(el.lineWidth ?? 1);
  doc.line(f.x, f.y, f.x + (f.w || 0), f.y + (f.h || 0));
}

/**
 * A line of text with {tokens} filled in for the page (see fillTokens). The frame's y is the
 * text baseline. Props: text, size, color, charSpace, align (left|center|right), uppercase.
 *
 * With a width (frame.w), the text is aligned inside that box; mirroring moves the box and keeps
 * the alignment. Without one, the text is anchored at (x, y); mirroring moves the anchor and
 * flips left/right alignment, so a left-aligned title becomes right-aligned at the other margin.
 *
 * With maxWidth, text too wide for it wraps at spaces onto up to maxLines lines (lineHeight apart).
 * The frame's y stays the last line's baseline with grow "up" (earlier lines go above it, so
 * whatever sits below doesn't move), or the first line's with grow "down". If it still doesn't fit
 * (a very long word, or too many lines), the size steps down towards minSize; past that, the last
 * line is shortened with "…".
 */
export function text(env, page, el, f) {
  let s = fillTokens(el.text ?? '', env, page);
  if (el.uppercase) s = s.toUpperCase();
  let align = el.align ?? 'left';
  let x = f.x;
  if (f.w != null) x = align === 'center' ? f.x + f.w / 2 : align === 'right' ? f.x + f.w : f.x;
  else if (f.mirrored) align = flipAlign(align);
  const style = { color: el.color ?? 'ink', charSpace: el.charSpace ?? 1, align };
  const size = el.size ?? 10;
  if (el.maxWidth == null || textWidth(env, s, size, style.charSpace) <= el.maxWidth) {
    drawText(env, s, x, f.y, size, style);
    return;
  }
  const fit = fitLines(env, pdfSafe(s), size, style.charSpace, el);
  const lh = (el.lineHeight ?? size * 1.2) * fit.size / size;
  const first = el.grow === 'down' ? f.y : f.y - (fit.lines.length - 1) * lh;
  fit.lines.forEach((line, i) => drawText(env, line, x, first + i * lh, fit.size, { ...style, charSpace: fit.charSpace }));
}

/** Wrap text to el.maxWidth and el.maxLines, shrinking it (down to el.minSize) if it must. */
function fitLines(env, s, size, cs, el) {
  const maxW = el.maxWidth, maxLines = el.maxLines ?? 2, minSize = el.minSize ?? size * 0.6;
  for (let sz = size; sz >= minSize - 1e-9; sz -= 0.5) {
    const k = sz / size;                          // letter spacing shrinks with the text
    const lines = wrapWords(env, s, sz, cs * k, maxW);
    if (lines.length <= maxLines && lines.every(l => textWidth(env, l, sz, cs * k) <= maxW)) return { lines, size: sz, charSpace: cs * k };
  }
  const charSpace = cs * minSize / size;
  return { lines: wrapText(env, s, minSize, charSpace, maxW, maxLines), size: minSize, charSpace };
}

/**
 * Section label with a rule underneath, e.g. "TASKS". The frame's y is the label baseline.
 * Props: label, size, color, charSpace, ruleOffset, ruleColor, ruleWidth.
 * Reports the rule's y as its bottom.
 */
export function heading(env, page, el, f) {
  const { doc } = env;
  drawText(env, el.label ?? '', f.x, f.y, el.size ?? 9, { color: el.color ?? 'ink', charSpace: el.charSpace ?? 1.8 });
  doc.setDrawColor(colorOf(env, el.ruleColor ?? 'ink'));
  doc.setLineWidth(el.ruleWidth ?? 0.9);
  const ry = f.y + (el.ruleOffset ?? 5);
  doc.line(f.x, ry, f.x + f.w, ry);
  return { bottom: ry };
}
