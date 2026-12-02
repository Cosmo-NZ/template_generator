// Navigation widgets: everything that links one page to another.

import { MONTHS_ABBR, DAYS_ABBR, dateKey, startOfWeek, pad2 } from '../../core/calendar.js';
import { colorOf, drawText, drawTriangle, drawLink, flipAlign } from '../draw.js';
import { resolveTarget } from '../targets.js';
import { holidaysOn } from './holidays.js';

/** The page's month: a calendar page's own month, or a day page's month. */
const currentMonth = page => (page.date ? page.date.getMonth() : page.month);

/**
 * 12 month tabs, each linking to that month's calendar page: a row across the frame, or a
 * column down it when the frame is `vertical` (tabs on the left or right side of the page).
 * Props: fill, activeFill, textColor, activeTextColor, radius, inset, labelSize, labelBaseline,
 * charSpace; gap, sideWidth, sideInset (used for placement by tabLayout).
 */
export function monthTabs(env, page, el, f) {
  const { doc } = env;
  const inset = el.inset ?? 0.75, r = el.radius ?? 3;
  const active = currentMonth(page);
  if (f.vertical) {
    const tabH = f.h / 12;
    // Same baseline relative to the tab's middle as the row version.
    const baseline = (el.labelBaseline ?? 13) - ((el.frame && el.frame.h) || 20) / 2;
    for (let i = 0; i < 12; i++) {
      const y = f.y + i * tabH;
      const on = i === active;
      doc.setFillColor(colorOf(env, on ? (el.activeFill ?? 'highlight') : (el.fill ?? 'tab')));
      doc.roundedRect(f.x, y + inset, f.w, tabH - inset * 2, r, r, 'F');
      drawText(env, MONTHS_ABBR[i], f.x + f.w / 2, y + tabH / 2 + baseline, el.labelSize ?? 7.5,
        { color: on ? (el.activeTextColor ?? 'ink') : (el.textColor ?? 'muted'), align: 'center', charSpace: el.charSpace ?? 0.7 });
      drawLink(env, f.x, y, f.w, tabH, env.plan.monthPage[i]);
    }
    return;
  }
  const tabW = f.w / 12;
  for (let i = 0; i < 12; i++) {
    const x = f.x + i * tabW;
    const on = i === active;
    doc.setFillColor(colorOf(env, on ? (el.activeFill ?? 'highlight') : (el.fill ?? 'tab')));
    doc.roundedRect(x + inset, f.y, tabW - inset * 2, f.h, r, r, 'F');
    drawText(env, MONTHS_ABBR[i], x + tabW / 2, f.y + (el.labelBaseline ?? 13), el.labelSize ?? 7.5,
      { color: on ? (el.activeTextColor ?? 'ink') : (el.textColor ?? 'muted'), align: 'center', charSpace: el.charSpace ?? 0.7 });
    drawLink(env, x, f.y, tabW, f.h, env.plan.monthPage[i]);
  }
}

/**
 * Pair of ◀ ▶ buttons. Props: prev, next (link target names), buttonWidth, gap, radius,
 * stroke, lineWidth, arrowSize.
 */
export function navButtons(env, page, el, f) {
  const { doc } = env;
  const bw = el.buttonWidth ?? 36, r = el.radius ?? 3, size = el.arrowSize ?? 6;
  const x1 = f.x, x2 = x1 + bw + (el.gap ?? 4);
  doc.setDrawColor(colorOf(env, el.stroke ?? 'ink'));
  doc.setLineWidth(el.lineWidth ?? 0.8);
  doc.roundedRect(x1, f.y, bw, f.h, r, r);
  doc.roundedRect(x2, f.y, bw, f.h, r, r);
  drawTriangle(env, x1 + bw / 2, f.y + f.h / 2, size, 'left');
  drawTriangle(env, x2 + bw / 2, f.y + f.h / 2, size, 'right');
  drawLink(env, x1, f.y, bw, f.h, resolveTarget(env, page, el.prev));
  drawLink(env, x2, f.y, bw, f.h, resolveTarget(env, page, el.next));
}

/**
 * The seven days of the current week, each linking to its Daily Plan page. Today is
 * highlighted; days outside the current month are greyed out; public holidays get a dot below.
 * Props: cellWidth, cellHeight, gap, radius, lineWidth, linkHeight, numberSize, numberBaseline,
 * numberCharSpace, daySize, dayBaseline, dayCharSpace, holidayDotY, holidayDotRadius.
 */
export function weekStrip(env, page, el, f) {
  const { doc } = env;
  const date = page.date;
  const cw = el.cellWidth ?? 34, ch = el.cellHeight ?? 15, gap = el.gap ?? 4, r = el.radius ?? 2.5;
  const ws = startOfWeek(date, env.options.weekStart);
  for (let i = 0; i < 7; i++) {
    const d = new Date(ws); d.setDate(ws.getDate() + i);
    const x = f.x + i * (cw + gap);
    const isToday = d.getTime() === date.getTime();
    const inMonth = d.getMonth() === date.getMonth() && d.getFullYear() === date.getFullYear();
    if (isToday) { doc.setFillColor(colorOf(env, 'highlight')); doc.roundedRect(x, f.y, cw, ch, r, r, 'F'); }
    doc.setDrawColor(colorOf(env, inMonth ? 'ink' : 'rule'));
    doc.setLineWidth(el.lineWidth ?? 0.7);
    doc.roundedRect(x, f.y, cw, ch, r, r);
    drawText(env, pad2(d.getDate()), x + cw / 2, f.y + (el.numberBaseline ?? 10.5), el.numberSize ?? 8,
      { color: inMonth ? 'ink' : 'faint', align: 'center', charSpace: el.numberCharSpace ?? 1.2 });
    drawText(env, DAYS_ABBR[d.getDay()], x + cw / 2, f.y + (el.dayBaseline ?? 22.5), el.daySize ?? 5.5,
      { color: inMonth ? 'muted' : 'faint', align: 'center', charSpace: el.dayCharSpace ?? 0.8 });
    if (holidaysOn(env, d)) {
      doc.setFillColor(colorOf(env, inMonth ? 'ink' : 'faint'));
      doc.circle(x + cw / 2, f.y + (el.holidayDotY ?? 27), el.holidayDotRadius ?? 1.3, 'F');
    }
    drawLink(env, x, f.y, cw, el.linkHeight ?? 24, env.plan.pageOf[dateKey(d)]);
  }
}

/**
 * Button switching between a day's Daily Plan and Daily Notes pages.
 * Props: label, labelX, arrow (left|right), arrowX, target, radius, lineWidth, labelSize,
 * labelBaseline, charSpace, arrowSize.
 */
export function pageToggle(env, page, el, f) {
  const { doc } = env;
  const r = el.radius ?? 3;
  doc.setDrawColor(colorOf(env, el.stroke ?? 'ink'));
  doc.setLineWidth(el.lineWidth ?? 0.9);
  doc.roundedRect(f.x, f.y, f.w, f.h, r, r);
  const arrow = () => drawTriangle(env, f.x + el.arrowX, f.y + f.h / 2, el.arrowSize ?? 6, el.arrow);
  const label = () => drawText(env, el.label ?? '', f.x + el.labelX, f.y + (el.labelBaseline ?? 13), el.labelSize ?? 8,
    { charSpace: el.charSpace ?? 1.4 });
  if (el.arrow === 'left') { arrow(); label(); } else { label(); arrow(); }
  drawLink(env, f.x, f.y, f.w, f.h, resolveTarget(env, page, el.target));
}

/**
 * Numbered tabs for a day's Daily Notes pages (only drawn when there's more than one).
 * Tabs sit at the frame's right edge (or left, with align "left"); the current page is highlighted.
 * Props: align, tabWidth, tabHeight, gap, radius, lineWidth, labelSize, labelBaseline.
 */
export function notesTabs(env, page, el, f) {
  const { doc } = env;
  const n = env.options.notesPages;
  if (page.type !== 'dayNotes' || n <= 1) return;
  const tw = el.tabWidth ?? 30, th = el.tabHeight ?? 14, gap = el.gap ?? 4, r = el.radius ?? 2.5;
  const align = f.mirrored ? flipAlign(el.align ?? 'right') : (el.align ?? 'right');
  const right = f.x + f.w;
  for (let k = 0; k < n; k++) {
    const tx = align === 'right' ? right - (n - k) * (tw + gap) + gap : f.x + k * (tw + gap);
    if (k === page.noteIndex) { doc.setFillColor(colorOf(env, 'highlight')); doc.roundedRect(tx, f.y, tw, th, r, r, 'F'); }
    doc.setDrawColor(colorOf(env, 'ink'));
    doc.setLineWidth(el.lineWidth ?? 0.7);
    doc.roundedRect(tx, f.y, tw, th, r, r);
    drawText(env, String(k + 1), tx + tw / 2, f.y + (el.labelBaseline ?? 10), el.labelSize ?? 7.5, { align: 'center' });
    drawLink(env, tx, f.y, tw, th, page.planPage + 1 + k);
  }
}

/**
 * Grid of 12 month buttons (used on the cover), each linking to that month's calendar page.
 * Props: columns, buttonWidth, buttonHeight, gapX, gapY, radius, fill, stroke, lineWidth,
 * labelSize, labelOffset (baseline below the button's middle), charSpace.
 * Reports the bottom of the last row.
 */
export function monthButtons(env, page, el, f) {
  const { doc } = env;
  const cols = el.columns ?? 4, bw = el.buttonWidth ?? 92, bh = el.buttonHeight ?? 46;
  const gx = el.gapX ?? 14, gy = el.gapY ?? 16, r = el.radius ?? 5;
  for (let i = 0; i < 12; i++) {
    const x = f.x + (i % cols) * (bw + gx);
    const y = f.y + Math.floor(i / cols) * (bh + gy);
    doc.setFillColor(colorOf(env, el.fill ?? 'paper'));
    doc.setDrawColor(colorOf(env, el.stroke ?? 'rule'));
    doc.setLineWidth(el.lineWidth ?? 0.8);
    doc.roundedRect(x, y, bw, bh, r, r, 'FD');
    drawText(env, MONTHS_ABBR[i], x + bw / 2, y + bh / 2 + (el.labelOffset ?? 4), el.labelSize ?? 11,
      { charSpace: el.charSpace ?? 2, align: 'center' });
    drawLink(env, x, y, bw, bh, env.plan.monthPage[i]);
  }
  return { bottom: f.y + Math.ceil(12 / cols) * (bh + gy) };
}
