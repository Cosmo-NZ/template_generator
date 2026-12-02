// Keeps the user's custom layout in this browser (localStorage), shared by the editor and the
// generator. Storage can be unavailable (private windows, blocked site data), so every access
// is guarded and callers get a clear success flag.

import { validateTemplate } from '../core/gridModel.js';

const KEY = 'plannerTemplate.custom.v1';
const SAVED_AT_KEY = 'plannerTemplate.custom.savedAt';

/** The saved custom template, or null if there isn't a valid one. */
export function loadCustomTemplate() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const t = JSON.parse(raw);
    return validateTemplate(t).length ? null : t;
  } catch (e) {
    return null;
  }
}

/** @returns {boolean} whether the template was saved */
export function saveCustomTemplate(template) {
  try {
    localStorage.setItem(KEY, JSON.stringify(template));
    localStorage.setItem(SAVED_AT_KEY, new Date().toISOString());
    return true;
  } catch (e) {
    return false;
  }
}

/** When the custom template was last saved, or null. */
export function customSavedAt() {
  try {
    const s = localStorage.getItem(SAVED_AT_KEY);
    return s ? new Date(s) : null;
  } catch (e) {
    return null;
  }
}

/** Storage key, so other pages can react when it changes in another tab. */
export const CUSTOM_TEMPLATE_KEY = KEY;

// The chosen colour theme, shared so the editor previews in the theme picked in the generator.
const THEME_KEY = 'plannerTemplate.theme';
export const THEME_CHOICE_KEY = THEME_KEY;

export function loadThemeChoice() {
  try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
}

export function saveThemeChoice(key) {
  try { localStorage.setItem(THEME_KEY, key); } catch (e) { /* not essential */ }
}

// How the page is shown: page shape, handedness, month-tab position and week number. Shared so
// the editor opens showing the page the way the generator will make it, and back again.
const VIEW_KEY = 'plannerTemplate.view';
const VIEW_FIELDS = ['pageShape', 'leftHanded', 'tabPosition', 'weekNumber'];

/** The saved view choices (unchecked: pass them through normalizeOptions), or {}. */
export function loadViewChoices() {
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}');
    return v && typeof v === 'object' ? Object.fromEntries(VIEW_FIELDS.filter(k => k in v).map(k => [k, v[k]])) : {};
  } catch (e) {
    return {};
  }
}

export function saveViewChoices(options) {
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(Object.fromEntries(VIEW_FIELDS.map(k => [k, options[k]]))));
  } catch (e) { /* not essential */ }
}

// The rest of the generator's form, so it's all still there after a visit to the layout editor
// (or closing the page): name, year, week start, font, schedule, notes pages, cover, which layout,
// the file name if you typed one, and which page is previewed.
const SETTINGS_KEY = 'plannerTemplate.settings';
const SETTINGS_FIELDS = ['name', 'year', 'weekStart', 'font', 'schedStart', 'schedEnd', 'interval', 'notesPages', 'cover',
  'layout', 'fileName', 'previewType'];

/** The saved generator settings (unchecked: pass options through normalizeOptions), or {}. */
export function loadGeneratorSettings() {
  try {
    const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return v && typeof v === 'object' ? Object.fromEntries(SETTINGS_FIELDS.filter(k => k in v).map(k => [k, v[k]])) : {};
  } catch (e) {
    return {};
  }
}

// Everything "Reset settings to defaults" clears. The saved custom layout isn't one of them:
// it's your own work, kept until you reset it in the editor.
const RESETTABLE_KEYS = [SETTINGS_KEY, VIEW_KEY, THEME_KEY, 'plannerTemplate.holidays'];

/**
 * Forget the saved settings so the generator starts from its defaults.
 * @returns {object} what was saved before, for restoreSettings (undo)
 */
export function resetSettings() {
  const before = {};
  try {
    for (const k of RESETTABLE_KEYS) { before[k] = localStorage.getItem(k); localStorage.removeItem(k); }
  } catch (e) { /* storage unavailable: nothing was saved anyway */ }
  return before;
}

/** Put back settings returned by resetSettings. */
export function restoreSettings(before) {
  try {
    for (const k of RESETTABLE_KEYS) {
      if (!(k in before)) continue;
      if (before[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, before[k]);
    }
  } catch (e) { /* not essential */ }
}

export function saveGeneratorSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(Object.fromEntries(SETTINGS_FIELDS.filter(k => k in settings).map(k => [k, settings[k]]))));
  } catch (e) { /* not essential */ }
}
