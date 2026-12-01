// Tests for the colour themes: completeness, readable contrast, and that every colour drawn in
// the PDF comes from the chosen theme.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { makeRecordingJsPDF } from './helpers/recorder.js';
import { buildPlanner } from '../src/render/buildPlanner.js';
import { THEMES, applyTheme } from '../src/core/themes.js';
import { FONTS, normalizeOptions } from '../src/core/settings.js';
import { withEditableDayPlan, findGrid } from '../src/core/gridModel.js';

const root = new URL('../', import.meta.url);
const classic = JSON.parse(readFileSync(new URL('templates/classic.json', root), 'utf8'));
const fontData = key => readFileSync(new URL(`assets/fonts/pdf/${FONTS[key].file}`, root)).toString('base64');

// WCAG contrast ratio between two hex colours.
const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('Navy matches the Classic template, which is the original palette with a darker grey', () => {
  assert.deepEqual(THEMES.navy.colors, classic.colors);
  assert.equal(THEMES.navy.colors.muted, '#5f687f', 'darkened from the original #6b7488');
});

test('every theme defines every colour role as a hex value', () => {
  for (const [key, theme] of Object.entries(THEMES)) {
    assert.deepEqual(Object.keys(theme.colors).sort(), Object.keys(classic.colors).sort(), `${key} roles`);
    for (const [role, hex] of Object.entries(theme.colors)) assert.match(hex, /^#[0-9a-f]{6}$/, `${key}.${role}`);
  }
});

test('every theme keeps text readable', () => {
  for (const [key, { colors: c }] of Object.entries(THEMES)) {
    assert.ok(contrast(c.ink, c.paper) >= 7, `${key}: text on the page`);
    assert.ok(contrast(c.ink, c.highlight) >= 7, `${key}: text on highlighted tabs and today's date`);
    assert.ok(contrast(c.muted, c.paper) >= 4.5, `${key}: secondary text on the page`);
    assert.ok(contrast(c.muted, c.tab) >= 4.5, `${key}: month tab labels`);
    assert.ok(contrast(c.muted, c.coverBg) >= 4.5, `${key}: cover subtitle`);
  }
});

test('applyTheme replaces only the theme roles and leaves the template alone', () => {
  const t = { ...classic, colors: { ...classic.colors, brand: '#123456' } };
  const themed = applyTheme(t, 'sage');
  assert.equal(themed.colors.ink, THEMES.sage.colors.ink);
  assert.equal(themed.colors.brand, '#123456', 'extra template colours are kept');
  assert.equal(t.colors.ink, classic.colors.ink, 'the original template is not modified');
  assert.deepEqual(applyTheme(classic, 'nonsense').colors, THEMES.navy.colors, 'unknown themes fall back to Navy');
});

test('every colour drawn comes from the chosen theme, including custom layouts', async () => {
  const custom = withEditableDayPlan(classic);
  findGrid(custom).blocks[0].titleColor = 'accent';         // a block set to a role follows the theme

  for (const key of Object.keys(THEMES)) {
    for (const template of [classic, custom]) {
      const rec = makeRecordingJsPDF(jsPDF);
      await buildPlanner({ jsPDF: rec.RecordingJsPDF, template, options: normalizeOptions({ theme: key }), fontData: fontData('ptsans') });
      const steps = rec.docs[0].pages.flat();
      const used = new Set(steps.flatMap(s => s.match(/#[0-9a-f]{6}/g) || []));
      const palette = new Set(Object.values(THEMES[key].colors));
      for (const hex of used) assert.ok(palette.has(hex), `${key}: ${hex} is not a ${key} colour`);
      assert.ok(used.has(THEMES[key].colors.ink), `${key}: text is drawn in the theme's ink`);
      if (template === custom) {
        const accentText = steps.some(s => s.startsWith('text ') && s.includes(`color=${THEMES[key].colors.accent}`));
        assert.ok(accentText, `${key}: an accent-coloured block title is drawn in the theme's accent`);
      }
    }
  }
});
