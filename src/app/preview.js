// Live preview: draws one page of the planner onto a canvas with the same template and widget
// code that produces the PDF.

import { FONTS, normalizeOptions } from '../core/settings.js';
import { applyTheme } from '../core/themes.js';
import { planPages } from '../core/pagePlan.js';
import { CanvasDoc } from '../render/canvasDoc.js';
import { renderPage, describePage } from '../render/renderPage.js';
import { pageSize } from '../render/buildPlanner.js';

/**
 * Draw the first page of the requested type (cover, January's calendar, or 1 January's
 * Daily Plan / first Daily Notes page). Falls back to January's calendar if the planner has
 * no page of that type (e.g. the cover is switched off).
 * @returns {object} the page that was drawn
 */
export function renderPreview(canvas, { template, options, pageType, holidays = {}, cssWidth = 318 }) {
  const o = normalizeOptions(options);
  template = applyTheme(template, o.theme);
  const { width, height } = pageSize(template, o.pageShape);
  const plan = planPages(o);
  let index = plan.pages.findIndex(p => p.type === pageType);
  if (index < 0) index = plan.pages.findIndex(p => p.type === 'month');
  const doc = new CanvasDoc(canvas, width, height, cssWidth);
  const env = { doc, template, options: o, plan, pageWidth: width, pageHeight: height, fontName: FONTS[o.font].name, holidays };
  const page = describePage(plan, index);
  renderPage(env, page);
  return page;
}
