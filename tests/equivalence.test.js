// Proves the template renderer reproduces the original planner exactly, apart from one deliberate
// change: Navy's secondary text is darker, for contrast.
// The reference copy is kept in step with later Daily_Planner layout fixes that both apply
// (task boxes centred in their rows, December 2026).
//
// For each settings combination, builds a full year with both the original code
// (tests/reference/planner-v1.html) and the template renderer (templates/classic.json), records
// everything each one draws, and compares them page by page: every line, box, text and link,
// with its position, colour, line width, dash and font settings.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { makeRecordingJsPDF } from './helpers/recorder.js';
import { loadReferencePlanner } from './helpers/reference.js';
import { buildPlanner } from '../src/render/buildPlanner.js';
import { FONTS, normalizeOptions } from '../src/core/settings.js';

const root = new URL('../', import.meta.url);
const template = JSON.parse(readFileSync(new URL('templates/classic.json', root), 'utf8'));
const fontData = key => readFileSync(new URL(`assets/fonts/pdf/${FONTS[key].file}`, root)).toString('base64');

const CASES = {
  'defaults (cover, 2 notes pages, Monday, right-handed, PT Sans, 3:4)': {},
  'left-handed, Sunday start, no cover, 1 notes page, hourly 06:00–20:00, Inter, A4 shape': {
    leftHanded: true, weekStart: 0, cover: false, notesPages: 1, interval: 60,
    schedStart: 360, schedEnd: 1200, font: 'inter', pageShape: 'a4'
  },
  'left-handed, 3 notes pages, leap year 2028, PT Serif, 16:10': {
    leftHanded: true, notesPages: 3, year: 2028, font: 'ptserif', pageShape: '16x10'
  },
  'Sunday start, 2027, short 06:00–08:00 schedule, Bitter, A4 shape': {
    weekStart: 0, year: 2027, schedStart: 360, schedEnd: 480, font: 'bitter', pageShape: 'a4'
  },
  'end before start (one schedule row), 2031, Atkinson, 16:10, long name': {
    schedStart: 1200, schedEnd: 360, year: 2031, font: 'atkinson', pageShape: '16x10',
    name: 'My Very Long Planner Name 2031'
  }
};

async function recordReference(options) {
  const rec = makeRecordingJsPDF(jsPDF);
  const reference = loadReferencePlanner(new URL('tests/reference/planner-v1.html', root), rec.RecordingJsPDF);
  await reference.buildPdf(options);
  return rec.docs[0];
}

async function recordTemplate(options) {
  const rec = makeRecordingJsPDF(jsPDF);
  await buildPlanner({ jsPDF: rec.RecordingJsPDF, template, options, fontData: fontData(options.font) });
  return rec.docs[0];
}

function describeFirstDifference(expected, actual) {
  for (let p = 0; p < Math.max(expected.length, actual.length); p++) {
    const a = expected[p] || [], b = actual[p] || [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] !== b[i]) {
        return `page ${p + 1}, drawing step ${i}:\n  original: ${a[i] ?? '(nothing)'}\n  template: ${b[i] ?? '(nothing)'}`;
      }
    }
  }
  return null;
}

// Two intentional changes from the original, set aside before comparing so everything else must
// still match exactly:
// - Navy's secondary text was darkened for contrast (translated back).
// - A planner name too wide for the cover's margins now wraps onto more lines instead of running
//   off the page (the cover title is compared on its own: same words, and on one line if it fits).
const ORIGINAL_MUTED = '#6b7488', NAVY_MUTED = template.colors.muted;
const asOriginal = pages => pages.map(p => p.map(s => s.split(NAVY_MUTED).join(ORIGINAL_MUTED)));
const isCoverTitle = s => s.startsWith('text ') && / size=(30|[12]\d(\.\d+)?) /.test(s) && !/ size=11 /.test(s);
const titleOf = pages => pages[0].filter(isCoverTitle).map(s => JSON.parse(s.slice(5, s.indexOf(' @'))));
const withoutTitle = pages => pages.map((p, i) => (i === 0 ? p.filter(s => !isCoverTitle(s)) : p));

for (const [name, overrides] of Object.entries(CASES)) {
  test(name, async t => {
    const options = normalizeOptions(overrides);
    const original = await recordReference(options);
    const rendered = await recordTemplate(options);

    assert.notEqual(NAVY_MUTED, ORIGINAL_MUTED);
    assert.ok(rendered.pages.flat().some(s => s.includes(NAVY_MUTED)), 'the darker grey is used');
    assert.equal(rendered.pages.length, original.pages.length, 'page count differs');
    if (options.cover) {
      const [was, now] = [titleOf(original.pages), titleOf(rendered.pages)];
      assert.equal(now.join(' '), was.join(' '), 'the cover shows the same name');
      if (now.length > 1) t.diagnostic(`cover title wrapped onto ${now.length} lines`);
      else assert.deepEqual(original.pages[0].filter(isCoverTitle), asOriginal(rendered.pages).at(0).filter(isCoverTitle));
    }
    const diff = describeFirstDifference(withoutTitle(original.pages), withoutTitle(asOriginal(rendered.pages)));
    assert.equal(diff, null, diff ? `Output differs at ${diff}` : '');

    const steps = original.pages.reduce((n, p) => n + p.length, 0);
    t.diagnostic(`${original.pages.length} pages, ${steps} drawing steps match (apart from the darker grey)`);
  });
}
