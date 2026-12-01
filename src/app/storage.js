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
