// Public holiday marks. Holidays come from env.holidays ({ 'YYYY-MM-DD': [names] }, see
// core/holidays.js); with none, nothing is drawn.

import { holidayKey } from '../../core/holidays.js';
import { colorOf, drawText, textWidth, fitText, flipAlign, pdfSafe } from '../draw.js';

/** Names of the holidays on a date, or null. */
export function holidaysOn(env, date) {
  const names = date && env.holidays && env.holidays[holidayKey(date)];
  return names && names.length ? names : null;
}

/**
 * A tinted label with the day's holiday names (on day pages, under the title). Without a
 * width, the frame's x is the label's left edge, or its right edge when mirrored or right-aligned.
 * Props: fill, color, size, charSpace, padX, height, baseline, radius, maxWidth, align.
 */
export function holidayLabel(env, page, el, f) {
  const names = holidaysOn(env, page.date);
  if (!names) return;
  const { doc } = env;
  const size = el.size ?? 6, cs = el.charSpace ?? 1, padX = el.padX ?? 5, h = el.height ?? f.h ?? 10;
  const label = fitText(env, pdfSafe(names.join(' · ')).toUpperCase(), size, cs, (el.maxWidth ?? 300) - 2 * padX);
  const w = textWidth(env, label, size, cs) + 2 * padX;
  const align = f.mirrored ? flipAlign(el.align ?? 'left') : (el.align ?? 'left');
  const x = align === 'right' ? f.x + (f.w ?? 0) - w : f.x;
  const r = el.radius ?? 2.5;
  doc.setFillColor(colorOf(env, el.fill ?? 'highlight'));
  doc.roundedRect(x, f.y, w, h, r, r, 'F');
  drawText(env, label, x + padX, f.y + (el.baseline ?? h / 2 + size * 0.36), size, { color: el.color ?? 'ink', charSpace: cs });
}
