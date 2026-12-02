// Content widgets: the areas people write in.

import { DAYS_ABBR, dateKey, fmtMins, pad2 } from '../../core/calendar.js';
import { colorOf, drawText, drawLink, wrapText, pdfSafe } from '../draw.js';
import { holidaysOn } from './holidays.js';

/**
 * Checkbox rows filling the frame down to its bottom edge. Each box is centred in its row, above
 * the row's writing line.
 * Props: rowHeight, boxSize, lineInset (where each row's line starts), boxLineWidth, lineWidth,
 * boxColor, lineColor.
 */
export function taskList(env, page, el, f) {
  const { doc } = env;
  const step = el.rowHeight ?? 22, box = el.boxSize ?? 10, inset = el.lineInset ?? 15;
  for (let y = f.y + step; y <= f.bottomY; y += step) {
    doc.setDrawColor(colorOf(env, el.boxColor ?? 'ink'));
    doc.setLineWidth(el.boxLineWidth ?? 0.7);
    doc.rect(f.x, y - step / 2 - box / 2, box, box);   // centred in its row
    doc.setDrawColor(colorOf(env, el.lineColor ?? 'rule'));
    doc.setLineWidth(el.lineWidth ?? 0.6);
    doc.line(f.x + inset, y, f.x + f.w, y);
  }
}

/**
 * Timed schedule. Rows run from the user's chosen start to end time at their chosen interval,
 * sharing the frame's height equally, each with a dashed half-way line.
 * Props: labelSize, labelBaseline, charSpace, halfLineInset, guides (x offsets of dashed
 * vertical guides), dash, lineWidth, halfLineWidth, halfLines (draw the dashed half-way lines;
 * default true), lineColor.
 */
export function schedule(env, page, el, f) {
  const { doc } = env;
  const { schedStart, schedEnd, interval } = env.options;
  const dash = el.dash ?? [2, 2];
  const lineColor = colorOf(env, el.lineColor ?? 'rule');
  const slots = Math.max(1, Math.round((schedEnd - schedStart) / interval));
  const top = f.y, bot = f.bottomY;
  const slotH = (bot - top) / slots;
  for (let i = 0; i <= slots; i++) {
    const y = top + i * slotH;
    doc.setDrawColor(lineColor);
    doc.setLineWidth(el.lineWidth ?? 0.6);
    doc.setLineDashPattern([], 0);
    doc.line(f.x, y, f.x + f.w, y);
    if (i < slots) {
      drawText(env, fmtMins(schedStart + i * interval), f.x, y + (el.labelBaseline ?? 11), el.labelSize ?? 7.5,
        { color: 'muted', charSpace: el.charSpace ?? 1.2 });
      if (el.halfLines !== false) {
        doc.setDrawColor(lineColor);
        doc.setLineWidth(el.halfLineWidth ?? 0.5);
        doc.setLineDashPattern(dash, 0);
        doc.line(f.x + (el.halfLineInset ?? 42), y + slotH / 2, f.x + f.w, y + slotH / 2);
        doc.setLineDashPattern([], 0);
      }
    }
  }
  doc.setDrawColor(lineColor);
  doc.setLineWidth(el.halfLineWidth ?? 0.5);
  doc.setLineDashPattern(dash, 0);
  for (const gx of el.guides ?? [36, 40]) doc.line(f.x + gx, top, f.x + gx, bot);
  doc.setLineDashPattern([], 0);
}

/** Evenly spaced writing lines from the frame's top down to its bottom. Props: spacing, color, lineWidth. */
export function ruledLines(env, page, el, f) {
  const { doc } = env;
  const step = el.spacing ?? 24;
  doc.setDrawColor(colorOf(env, el.color ?? 'rule'));
  doc.setLineWidth(el.lineWidth ?? 0.6);
  for (let y = f.y + step; y <= f.bottomY; y += step) doc.line(f.x, y, f.x + f.w, y);
}

/**
 * Month calendar: weekday headings and a box per date (4–6 rows, following the user's week
 * start), each linking to that day's Daily Plan page. Weekends are shaded.
 * Props: gap, cellHeight, scaleWithPage (grow boxes in proportion on taller page shapes),
 * headerBaseline (relative to the grid top), headerSize, headerCharSpace, radius, lineWidth,
 * weekendFill, numberSize, numberX, numberBaseline, numberCharSpace.
 * Reports the bottom of the last row.
 */
export function monthCalendar(env, page, el, f) {
  const { doc } = env;
  const { year, weekStart } = env.options;
  const month = page.month;
  const gap = el.gap ?? 4, r = el.radius ?? 3;
  const cellW = (f.w - 6 * gap) / 7;
  const cellH = el.scaleWithPage
    ? (el.cellHeight ?? 58) * env.pageHeight / env.template.page.designHeight
    : (el.cellHeight ?? 58);
  const headY = f.y + (el.headerBaseline ?? -8);
  for (let c = 0; c < 7; c++) {
    drawText(env, DAYS_ABBR[(weekStart + c) % 7], f.x + c * (cellW + gap) + cellW / 2, headY, el.headerSize ?? 6.5,
      { color: 'muted', align: 'center', charSpace: el.headerCharSpace ?? 1 });
  }
  const first = new Date(year, month, 1);
  const offset = (first.getDay() - weekStart + 7) % 7;
  const dim = new Date(year, month + 1, 0).getDate();
  const rows = Math.ceil((offset + dim) / 7);
  for (let d = 1; d <= dim; d++) {
    const idx = offset + d - 1;
    const x = f.x + (idx % 7) * (cellW + gap);
    const y = f.y + Math.floor(idx / 7) * (cellH + gap);
    const dow = new Date(year, month, d).getDay();
    const holidays = holidaysOn(env, new Date(year, month, d));
    const fill = holidays ? (el.holidayFill ?? 'highlight') : (dow === 0 || dow === 6) ? (el.weekendFill ?? 'tab') : null;
    if (fill) { doc.setFillColor(colorOf(env, fill)); doc.roundedRect(x, y, cellW, cellH, r, r, 'F'); }
    doc.setDrawColor(colorOf(env, 'ink'));
    doc.setLineWidth(el.lineWidth ?? 0.7);
    doc.roundedRect(x, y, cellW, cellH, r, r);
    drawText(env, pad2(d), x + (el.numberX ?? 6), y + (el.numberBaseline ?? 13), el.numberSize ?? 9,
      { charSpace: el.numberCharSpace ?? 1 });
    if (holidays) {
      // Holiday names under the date, wrapped to the box; as many lines as fit (at most 4).
      const size = el.holidaySize ?? 5.5, cs = el.holidayCharSpace ?? 0.5, lh = el.holidayLineHeight ?? 6.6;
      const top = y + (el.numberBaseline ?? 13) + (el.holidayGap ?? 9);
      const maxLines = Math.max(1, Math.min(el.holidayMaxLines ?? 4, Math.floor((y + cellH - 4 - top) / lh) + 1));
      const lines = wrapText(env, pdfSafe(holidays.join(' · ')).toUpperCase(), size, cs, cellW - 2 * (el.numberX ?? 6), maxLines);
      lines.forEach((line, i) => drawText(env, line, x + (el.numberX ?? 6), top + i * lh, size, { color: 'ink', charSpace: cs }));
    }
    drawLink(env, x, y, cellW, cellH, env.plan.pageOf[dateKey(new Date(year, month, d))]);
  }
  return { bottom: f.y + rows * (cellH + gap) };
}
