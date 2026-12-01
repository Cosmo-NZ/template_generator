// Draws one planner page from the template: expands shared parts, then draws each element in
// order (later elements draw on top).

import { dateKey } from '../core/calendar.js';
import { WIDGETS } from './widgets/index.js';
import { resolveFrame } from './layout.js';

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

/** Draw a page. `env` holds the document, template, options, page plan and page size. */
export function renderPage(env, page) {
  const placed = {};
  for (const el of pageElements(env.template, page.type)) {
    const widget = WIDGETS[el.type];
    if (!widget) throw new Error(`Unknown element type "${el.type}" on the "${page.type}" page.`);
    const frame = resolveFrame(el, env, placed);
    const result = widget(env, page, el, frame) || {};
    if (el.id) placed[el.id] = result.bottom ?? frame.bottomY ?? frame.y;
  }
}
