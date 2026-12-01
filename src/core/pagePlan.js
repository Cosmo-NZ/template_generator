// Works out every page in the planner, in order, and the page number of each link target.
// Order: [cover], then for each month its calendar page followed by, for each day,
// that day's Daily Plan page and its Daily Notes pages.

import { daysInYear, dateKey } from './calendar.js';

/**
 * @returns {{ pages: Array<{type:string, month?:number, date?:Date, noteIndex?:number}>,
 *             pageOf: Object<string, number>, monthPage: number[] }}
 *   pages      — one entry per PDF page (page number = index + 1)
 *   pageOf     — dateKey → that day's Daily Plan page number
 *   monthPage  — month index → that month's calendar page number
 */
export function planPages(options) {
  const pages = [];
  const pageOf = {};
  const monthPage = [];
  if (options.cover) pages.push({ type: 'cover' });
  for (const date of daysInYear(options.year)) {
    if (date.getDate() === 1) {
      pages.push({ type: 'month', month: date.getMonth() });
      monthPage[date.getMonth()] = pages.length;
    }
    pages.push({ type: 'dayPlan', date });
    pageOf[dateKey(date)] = pages.length;
    for (let k = 0; k < options.notesPages; k++) pages.push({ type: 'dayNotes', date, noteIndex: k });
  }
  return { pages, pageOf, monthPage };
}
