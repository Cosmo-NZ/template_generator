// Named link targets used in templates, resolved to page numbers for the current page.
// Keeping links symbolic ("nextWeek", "notes") is what lets one template drive every page.

import { dateKey } from '../core/calendar.js';

const shift = (date, days) => { const d = new Date(date); d.setDate(date.getDate() + days); return d; };

const TARGETS = {
  // A week back/forward from a day page, clamped to the first/last day of the year.
  prevWeek: ({ plan }, page) =>
    plan.pageOf[dateKey(shift(page.date, -7))] || plan.pageOf[dateKey(new Date(page.date.getFullYear(), 0, 1))],
  nextWeek: ({ plan }, page) =>
    plan.pageOf[dateKey(shift(page.date, 7))] || plan.pageOf[dateKey(new Date(page.date.getFullYear(), 11, 31))],

  // A month back/forward from a calendar page. January's "previous" goes to the cover, if there is one.
  prevMonth: ({ plan, options }, page) =>
    page.month > 0 ? plan.monthPage[page.month - 1] : (options.cover ? 1 : null),
  nextMonth: ({ plan }, page) =>
    page.month < 11 ? plan.monthPage[page.month + 1] : null,

  // Between a day's Daily Plan page and its first Daily Notes page.
  plan: (env, page) => page.planPage,
  notes: (env, page) => page.planPage + 1,

  cover: ({ options }) => (options.cover ? 1 : null)
};

export const TARGET_NAMES = Object.keys(TARGETS);

/** Page number for a named target on this page, or null when there's nowhere to go. */
export function resolveTarget(env, page, name) {
  if (name == null) return null;
  const fn = TARGETS[name];
  if (!fn) throw new Error(`Unknown link target "${name}". Expected one of: ${TARGET_NAMES.join(', ')}.`);
  return fn(env, page) || null;
}
