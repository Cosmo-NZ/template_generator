// Loads the planner fonts in the browser: as base64 for embedding in the PDF, and as web fonts
// so the canvas preview draws with the same typeface.

import { FONTS, DEFAULT_FONT } from '../core/settings.js';

const FONT_DIR = 'assets/fonts/pdf/';
const base64Cache = {};
const faceCache = {};

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** The font's TTF as base64, for jsPDF. */
export function fontBase64(key) {
  if (!base64Cache[key]) {
    base64Cache[key] = fetch(FONT_DIR + FONTS[key].file)
      .then(r => { if (!r.ok) throw new Error(`Couldn't load the ${FONTS[key].label} font (${r.status}).`); return r.arrayBuffer(); })
      .then(toBase64);
    base64Cache[key].catch(() => { delete base64Cache[key]; });   // allow a retry after a failure
  }
  return base64Cache[key];
}

/**
 * Make sure the browser can draw with the font (bold), for the preview. PT Sans bold is already
 * declared in the stylesheet; the others are registered from their TTF files on first use.
 */
export function ensureWebFont(key) {
  if (!faceCache[key]) {
    const { name, file } = FONTS[key];
    if (key !== DEFAULT_FONT) document.fonts.add(new FontFace(name, `url(${FONT_DIR}${file})`, { weight: '700' }));
    faceCache[key] = document.fonts.load(`700 12px "${name}"`);
  }
  return faceCache[key];
}
