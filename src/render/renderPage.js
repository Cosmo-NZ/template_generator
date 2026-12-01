// Draws one planner page from the template: expands shared parts, then draws each element in
// order (later elements draw on top).

import { dateKey } from '../core/calendar.js';
import { WIDGETS } from './widgets/index.js';
import { resolveFrame, tabLayout } from './layout.js';

/** A page type's element list with any {"include": "partName"} entries expanded. */
export function pageElements(template, type) {
  const list = template.pages[type];
  if (!list) throw new Error(`The template has no "${type}" page.`);
  return list.flatMap(el => {
    if (!el.include) return [el];
    const part = template.parts && template.parts[el.include];
    if (!part) throw new Error(`The "${type}" page includes "${el.include}", which isn't defined under "parts".`);
    return part;
  });
}

/** Add the page number and, for day pages, the number of that day's Daily Plan page. */
export function describePage(plan, index) {
  const p = { ...plan.pages[index], number: index + 1 };
  if (p.date) p.planPage = plan.pageOf[dateKey(p.date)];
  return p;
}

/**
 * Draw a page. `env` holds the document, template, options, page plan and page size.
 * Elements with `"when": "<option>"` are only drawn when that option is on.
 * On pages with month tabs, the tabs go where the user chose and the rest of the page moves
 * to suit (see tabLayout).
 */
export function renderPage(env, page) {
  const elements = pageElements(env.template, page.type);
  const tabsEl = elements.find(el => el.type === 'monthTabs');
  const tabs = tabsEl ? tabLayout(env, tabsEl) : null;
  const penv = tabs ? { ...env, chrome: tabs } : env;
  const placed = {};
  for (const el of elements) {
    if (el.when && !env.options[el.when]) continue;
    const widget = WIDGETS[el.type];
    if (!widget) throw new Error(`Unknown element type "${el.type}" on the "${page.type}" page.`);
    const frame = el === tabsEl ? tabs.tabs : resolveFrame(el, penv, placed);
    const result = widget(penv, page, el, frame) || {};
    if (el.id) placed[el.id] = result.bottom ?? frame.bottomY ?? frame.y;
  }
}
