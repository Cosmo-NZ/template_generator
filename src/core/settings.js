// User-facing settings: page shapes, fonts and the default options.
// These describe *what the user chose*; the look of each page lives in the template (templates/*.json).

import { THEMES, DEFAULT_THEME } from './themes.js';

/** Page shapes share the template's width and differ only in height. */
export const PAGE_SHAPES = {
  '3x4': {
    short: '3:4', height: 720,
    option: '3:4 — e-ink tablets and 13″ iPads',
    desc: 'For e-ink tablets (Boox, reMarkable, Kindle Scribe, Kobo, Supernote) and 13″ iPads.'
  },
  'a4': {
    short: 'A4 shape', height: 540 * Math.SQRT2,
    option: 'A4 shape (0.71) — 11″ iPads, iPad mini, printing',
    desc: 'For 11″ iPads, iPad mini, Surface Pro, and printing on A4.'
  },
  '16x10': {
    short: '16:10', height: 864,
    option: '16:10 — Samsung and other Android tablets',
    desc: 'For Samsung Galaxy Tab and other Android tablets.'
  }
};
export const DEFAULT_SHAPE = '3x4';

/**
 * Planner fonts. Each is a latin-subset bold (700) TTF in assets/fonts/pdf/. The planner is set
 * entirely in bold, so one weight per face covers both the PDF and the on-screen preview.
 */
export const FONTS = {
  ptsans:   { name: 'PT Sans',               file: 'pt-sans-700.ttf',               group: 'default', label: 'PT Sans (default)',     stack: "'PT Sans','Trebuchet MS',sans-serif" },
  inter:    { name: 'Inter',                 file: 'inter-700.ttf',                 group: 'sans',    label: 'Inter',                 stack: "'Inter',sans-serif" },
  atkinson: { name: 'Atkinson Hyperlegible', file: 'atkinson-hyperlegible-700.ttf', group: 'sans',    label: 'Atkinson Hyperlegible', stack: "'Atkinson Hyperlegible',sans-serif" },
  bitter:   { name: 'Bitter',                file: 'bitter-700.ttf',                group: 'serif',   label: 'Bitter',                stack: "'Bitter',serif" },
  ptserif:  { name: 'PT Serif',              file: 'pt-serif-700.ttf',              group: 'serif',   label: 'PT Serif',              stack: "'PT Serif',serif" }
};
export const DEFAULT_FONT = 'ptsans';

/** Where the month tabs go on calendar and day pages. */
export const TAB_POSITIONS = {
  top: 'Top', bottom: 'Bottom', left: 'Left side', right: 'Right side'
};

export const DEFAULT_OPTIONS = {
  name: 'Planner Name Here',
  year: 2026,
  weekStart: 1,          // 1 = Monday, 0 = Sunday
  leftHanded: false,
  font: DEFAULT_FONT,
  theme: DEFAULT_THEME,
  pageShape: DEFAULT_SHAPE,
  schedStart: 510,       // minutes since midnight (08:30)
  schedEnd: 1020,        // 17:00
  interval: 30,          // minutes per schedule row
  notesPages: 2,
  cover: true,
  tabPosition: 'top',
  weekNumber: false      // show "WEEK 07" beside the arrows on day pages
};

/** Fill in defaults and fall back from unknown values, so the renderer can trust its input. */
export function normalizeOptions(o = {}) {
  const r = { ...DEFAULT_OPTIONS, ...o };
  if (!PAGE_SHAPES[r.pageShape]) r.pageShape = DEFAULT_SHAPE;
  if (!FONTS[r.font]) r.font = DEFAULT_FONT;
  if (!THEMES[r.theme]) r.theme = DEFAULT_THEME;
  if (!TAB_POSITIONS[r.tabPosition]) r.tabPosition = 'top';
  r.weekNumber = !!r.weekNumber;
  r.leftHanded = !!r.leftHanded;
  r.name = String(r.name || '').trim() || 'Daily Planner';
  return r;
}

export const ptToIn = pt => String(+(pt / 72).toFixed(2));   // 540 → "7.5", 720 → "10", 763.7 → "10.61"
