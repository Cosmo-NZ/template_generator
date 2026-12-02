// Builds the complete planner PDF from a template and the user's options.
// Environment-neutral: the caller supplies the jsPDF constructor and the font data, so the same
// code runs in the browser and under Node (for tests).

import { PAGE_SHAPES, FONTS, normalizeOptions } from '../core/settings.js';
import { applyTheme } from '../core/themes.js';
import { planPages } from '../core/pagePlan.js';
import { renderPage, describePage } from './renderPage.js';

/** Page size in points for a template and page shape. */
export function pageSize(template, pageShape) {
  return { width: template.page.width, height: PAGE_SHAPES[pageShape].height };
}

/**
 * @param {object}   args
 * @param {Function} args.jsPDF       jsPDF constructor
 * @param {object}   args.template    parsed template JSON
 * @param {object}   args.options     user options (see DEFAULT_OPTIONS)
 * @param {string}   args.fontData    the chosen font's TTF as base64
 * @param {object}   [args.holidays]  public holidays by date, { 'YYYY-MM-DD': [names] } (see core/holidays.js)
 * @param {Function} [args.onProgress] called with a fraction from 0 to 1
 * @param {boolean}  [args.compress=true]
 * @returns {Promise<object>} the jsPDF document
 */
export async function buildPlanner({ jsPDF, template: baseTemplate, options, fontData, holidays = {}, onProgress, compress = true }) {
  const o = normalizeOptions(options);
  const template = applyTheme(baseTemplate, o.theme);
  const { width: PW, height: PH } = pageSize(template, o.pageShape);
  const doc = new jsPDF({ unit: 'pt', format: [PW, PH], compress });

  // Embed the chosen font; fall back to Helvetica if that fails, so the planner still builds.
  let fontName = 'helvetica';
  try {
    const vfsName = o.font + '-700.ttf';
    doc.addFileToVFS(vfsName, fontData);
    doc.addFont(vfsName, FONTS[o.font].name, 'normal');
    doc.addFont(vfsName, FONTS[o.font].name, 'bold');
    fontName = FONTS[o.font].name;
  } catch (e) {
    console.warn('Font embed failed; using Helvetica.', e);
  }

  const plan = planPages(o);
  const env = { doc, template, options: o, plan, pageWidth: PW, pageHeight: PH, fontName, holidays };
  const total = plan.pages.length;
  for (let i = 0; i < total; i++) {
    if (i > 0) doc.addPage([PW, PH]);
    renderPage(env, describePage(plan, i));
    if (i % 40 === 39) {                       // let the browser repaint the progress bar
      onProgress && onProgress((i + 1) / total);
      await new Promise(r => setTimeout(r, 0));
    }
  }
  onProgress && onProgress(1);
  return doc;
}
