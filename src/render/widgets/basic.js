// Basic widgets: shapes, text and section headings.
// Every widget has the signature (env, page, el, frame) and may return { bottom } so later
// elements can be positioned below it.

import { colorOf, drawText, fillTokens, flipAlign } from '../draw.js';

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
 */
export function text(env, page, el, f) {
  let s = fillTokens(el.text ?? '', env, page);
  if (el.uppercase) s = s.toUpperCase();
  let align = el.align ?? 'left';
  let x = f.x;
  if (f.w != null) x = align === 'center' ? f.x + f.w / 2 : align === 'right' ? f.x + f.w : f.x;
  else if (f.mirrored) align = flipAlign(align);
  drawText(env, s, x, f.y, el.size ?? 10, { color: el.color ?? 'ink', charSpace: el.charSpace ?? 1, align });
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
