// Calendar names and date helpers shared by the planner logic and the renderer.

export const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST',
  'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
export const MONTHS_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const DAYS_FULL = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
export const DAYS_ABBR = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** Every date in the given year, in order. */
export function daysInYear(year) {
  const days = [];
  const d = new Date(year, 0, 1);
  while (d.getFullYear() === year) {
    days.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return days;
}

/** Stable key for a calendar date, independent of time of day. */
export function dateKey(d) {
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

/** First day of the week containing `d`, where weekStart is 0 (Sunday) or 1 (Monday). */
export function startOfWeek(d, weekStart) {
  const r = new Date(d);
  const diff = (d.getDay() - weekStart + 7) % 7;
  r.setDate(d.getDate() - diff);
  return r;
}

/**
 * Week of the year for `d`.
 * Monday start (weekStart 1): ISO 8601 — weeks start on Monday and week 1 contains the year's
 * first Thursday, so 1 January can fall in week 52 or 53 of the previous year.
 * Sunday start (weekStart 0): week 1 is the Sunday–Saturday week containing 1 January.
 * Works in whole days, so daylight-saving changes can't shift the result.
 */
export function weekNumber(d, weekStart) {
  const day = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;   // days since the epoch
  if (weekStart === 1) {
    const dow = (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getDay() + 6) % 7;   // Monday = 0
    const thursday = day - dow + 3;                                // this week's Thursday decides its year
    const year = new Date(thursday * 864e5).getUTCFullYear();
    const jan1 = Date.UTC(year, 0, 1) / 864e5;
    return Math.floor((thursday - jan1) / 7) + 1;
  }
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week1Start = Date.UTC(d.getFullYear(), 0, 1) / 864e5 - jan1.getDay();   // the Sunday on or before 1 Jan
  return Math.floor((day - week1Start) / 7) + 1;
}

/** Minutes since midnight → "HH:MM". */
export function fmtMins(m) {
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

export const pad2 = n => String(n).padStart(2, '0');
