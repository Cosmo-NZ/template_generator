// The planner name on the cover: long names wrap (growing upwards, so nothing below moves),
// very long words shrink, and every line stays inside the page margins in every font.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { makeRecordingJsPDF } from './helpers/recorder.js';
import { buildPlanner } from '../src/render/buildPlanner.js';
import { FONTS, PAGE_SHAPES, normalizeOptions } from '../src/core/settings.js';

const root = new URL('../', import.meta.url);
const classic = JSON.parse(readFileSync(new URL('templates/classic.json', root), 'utf8'));
const fontData = key => readFileSync(new URL(`assets/fonts/pdf/${FONTS[key].file}`, root)).toString('base64');

/** The cover's title lines: [{ str, x, y, size, cs, width }]. */
async function coverTitle(name, overrides = {}) {
  const options = normalizeOptions({ name, notesPages: 1, ...overrides });
  const rec = makeRecordingJsPDF(jsPDF);
  await buildPlanner({ jsPDF: rec.RecordingJsPDF, template: classic, options, fontData: fontData(options.font) });
  const { real, pages } = rec.docs[0];
  return pages[0].filter(s => s.startsWith('text ') && / color=#212a52 /.test(s)).map(s => {
    const str = JSON.parse(s.slice(5, s.indexOf(' @')));
    const [x, y] = s.split('@')[1].split(' ')[0].split(',').map(Number);
    const size = +s.match(/size=([\d.]+)/)[1], cs = +s.match(/cs=([\d.]+)/)[1];
    real.setFontSize(size);
    return { str, x, y, size, cs, width: real.getTextWidth(str) + cs * (str.length - 1) };
  }).filter(l => l.size > 12);                     // the month buttons are 11 pt
}

const inside = l => l.x >= 36 - 1e-2 && l.x + l.width <= 504 + 1e-2;   // positions are recorded to 0.001 pt

test('a name that fits stays on one line, as before', async () => {
  const [line, ...rest] = await coverTitle('Planner Name Here');
  assert.equal(rest.length, 0);
  assert.equal(line.str, 'PLANNER NAME HERE');
  assert.equal(line.size, 30);
  assert.equal(line.y, 240);
});

test('long names wrap upwards inside the margins, in every font and page shape', async () => {
  const name = 'The Cramer Family Household and Garden Daily Planner';
  for (const font of Object.keys(FONTS)) {
    for (const pageShape of Object.keys(PAGE_SHAPES)) {
      const lines = await coverTitle(name, { font, pageShape });
      const dy = (PAGE_SHAPES[pageShape].height - 720) / 2;
      assert.ok(lines.length >= 2 && lines.length <= 3, `${font}: wrapped (${lines.length} lines)`);
      assert.equal(lines.map(l => l.str).join(' '), name.toUpperCase(), `${font}: every word, in order`);
      assert.ok(lines.every(inside), `${font} ${pageShape}: inside the margins`);
      assert.ok(Math.abs(lines.at(-1).y - (240 + dy)) < 1e-3, 'the last line keeps the original baseline');
      for (let i = 1; i < lines.length; i++) assert.ok(lines[i].y > lines[i - 1].y, 'lines go down the page in order');
      for (const l of lines) assert.ok(Math.abs(l.x + l.width / 2 - 270) < 1e-2, 'each line centred');
    }
  }
});

test('a very long word shrinks to fit, and an endless name is cut short', async () => {
  const word = await coverTitle('Supercalifragilisticexpialidocious');
  assert.equal(word.length, 1);
  assert.ok(word[0].size < 30 && inside(word[0]), `shrunk to ${word[0].size} pt and fits`);

  const endless = await coverTitle('Word '.repeat(60));
  assert.ok(endless.length <= 3 && endless.every(inside));
  assert.ok(endless.at(-1).str.endsWith('…'));
});
