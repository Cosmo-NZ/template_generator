// Tests for the month-tab position option and the week-number label.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { makeRecordingJsPDF } from './helpers/recorder.js';
import { buildPlanner } from '../src/render/buildPlanner.js';
import { FONTS, PAGE_SHAPES, normalizeOptions } from '../src/core/settings.js';
import { withEditableDayPlan } from '../src/core/gridModel.js';
import { planPages } from '../src/core/pagePlan.js';

const root = new URL('../', import.meta.url);
const classic = JSON.parse(readFileSync(new URL('templates/classic.json', root), 'utf8'));
const fontData = key => readFileSync(new URL(`assets/fonts/pdf/${FONTS[key].file}`, root)).toString('base64');

async function record(template, overrides) {
  const options = normalizeOptions(overrides);
  const rec = makeRecordingJsPDF(jsPDF);
  await buildPlanner({ jsPDF: rec.RecordingJsPDF, template, options, fontData: fontData(options.font) });
  return { pages: rec.docs[0].pages, options };
}

/** Bounding box of a recorded drawing step (texts as their anchor point), or null for page markers. */
function box(step) {
  let m;
  const n = s => +s;
  if ((m = step.match(/^text (".*") @([-\d.]+),([-\d.]+) /))) return { kind: 'text', str: JSON.parse(m[1]), x0: n(m[2]), y0: n(m[3]), x1: n(m[2]), y1: n(m[3]) };
  if ((m = step.match(/^line ([-\d.]+),([-\d.]+)→([-\d.]+),([-\d.]+)/))) {
    const [a, b, c, d] = m.slice(1).map(n);
    return { kind: 'line', x0: Math.min(a, c), y0: Math.min(b, d), x1: Math.max(a, c), y1: Math.max(b, d) };
  }
  if ((m = step.match(/^(rect|roundedRect|link) ([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)/))) {
    const [x, y, w, h] = m.slice(2).map(n);
    const page = step.match(/→ page (\d+)/);
    return { kind: m[1], x0: x, y0: y, x1: x + w, y1: y + h, target: page ? +page[1] : undefined };
  }
  if ((m = step.match(/^triangle ((?:[-\d.]+,?){6})/))) {
    const v = m[1].split(',').map(n), xs = [v[0], v[2], v[4]], ys = [v[1], v[3], v[5]];
    return { kind: 'triangle', x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  if ((m = step.match(/^circle ([-\d.]+),([-\d.]+) r=([\d.]+)/))) {
    const [x, y, r] = m.slice(1).map(n);
    return { kind: 'circle', x0: x - r, y0: y - r, x1: x + r, y1: y + r };
  }
  return null;
}

const EPS = 0.01;
const inside = (b, r) => b.x0 >= r.x0 - EPS && b.x1 <= r.x1 + EPS && b.y0 >= r.y0 - EPS && b.y1 <= r.y1 + EPS;
const apart = (b, r) => b.x1 <= r.x0 + EPS || b.x0 >= r.x1 - EPS || b.y1 <= r.y0 + EPS || b.y0 >= r.y1 - EPS;

/** The strip the tabs should occupy for a position, and the clear space content must keep from it. */
function tabStrip(position, PH) {
  return {
    top: { x0: 36, x1: 504, y0: 14, y1: 34 },
    bottom: { x0: 36, x1: 504, y0: PH - 34, y1: PH - 14 },
    left: { x0: 8, x1: 32, y0: 14, y1: PH - 36 },
    right: { x0: 508, x1: 532, y0: 14, y1: PH - 36 }
  }[position];
}

// ---------- tab positions ----------

for (const tabPosition of ['top', 'bottom', 'left', 'right']) {
  test(`month tabs on the ${tabPosition}: tabs fill their strip, content keeps clear, links unchanged`, async () => {
    for (const template of [classic, withEditableDayPlan(classic)]) {
      for (const [pageShape, leftHanded] of [['3x4', false], ['16x10', true]]) {
        const { pages, options } = await record(template, { tabPosition, pageShape, leftHanded, notesPages: 2, weekNumber: true });
        const PH = PAGE_SHAPES[pageShape].height;
        const strip = tabStrip(tabPosition, PH);
        const { monthPage } = planPages(options);
        for (const p of [2, 3, 4]) {                     // January calendar, 1 Jan plan, 1 Jan notes
          const boxes = pages[p - 1].map(box).filter(Boolean);
          const where = `${tabPosition}, ${pageShape}${leftHanded ? ', left-handed' : ''}, page ${p}`;
          for (const b of boxes) {
            assert.ok(b.x0 >= -EPS && b.x1 <= 540 + EPS && b.y0 >= -EPS && b.y1 <= PH + EPS, `${where}: ${b.kind} is on the page`);
            assert.ok(inside(b, strip) || apart(b, strip), `${where}: ${b.kind} at ${b.x0},${b.y0} straddles the tab strip`);
          }
          const tabParts = boxes.filter(b => inside(b, strip));
          assert.equal(tabParts.length, 36, `${where}: 12 tabs, labels and links in the strip, nothing else`);
          assert.deepEqual(tabParts.filter(b => b.kind === 'link').map(b => b.target), monthPage, `${where}: tabs link to the month pages`);
          const content = boxes.filter(b => !inside(b, strip));
          if (tabPosition === 'bottom') assert.ok(Math.max(...content.map(b => b.y1)) <= strip.y0 - 12 + EPS, `${where}: content stops 12 pt above the tabs`);
          if (tabPosition !== 'top') assert.ok(Math.min(...content.map(b => b.y0)) >= 14 - EPS, `${where}: content starts at the top margin`);
        }
      }
    }
  });
}

// ---------- week number ----------

test('week number: shown beside the arrows only when switched on, with the right number', async () => {
  const on = await record(classic, { weekNumber: true, notesPages: 1 });
  const { pageOf } = planPages(on.options);
  const labelOn = (pages, key) => pages[pageOf[key] - 1].map(box).filter(b => b && b.kind === 'text' && b.str.startsWith('WEEK '));
  assert.deepEqual(labelOn(on.pages, '2026-1-1').map(b => b.str), ['WEEK 01'], 'Thursday 1 January 2026');
  assert.deepEqual(labelOn(on.pages, '2026-12-31').map(b => b.str), ['WEEK 53'], '2026 has 53 ISO weeks');
  assert.deepEqual(on.pages[pageOf['2026-1-1']].map(box).filter(b => b && b.kind === 'text' && b.str.startsWith('WEEK ')).map(b => b.str),
    ['WEEK 01'], 'also on the Daily Notes page');

  const sunday = await record(classic, { weekNumber: true, weekStart: 0, notesPages: 1 });
  assert.deepEqual(labelOn(sunday.pages, '2026-1-4').map(b => b.str), ['WEEK 02'], 'Sunday start: Sunday 4 January starts week 2');

  const off = await record(classic, { notesPages: 1 });
  assert.ok(!off.pages.flat().some(s => s.startsWith('text "WEEK ')), 'hidden by default');
  assert.ok(!on.pages[1].some(s => s.startsWith('text "WEEK ')), 'not on the month calendar');
});

test('week number never touches the day title, in any font or hand', async t => {
  const measure = new jsPDF({ unit: 'pt', format: [540, 720] });
  for (const [key, f] of Object.entries(FONTS)) {
    measure.addFileToVFS(key + '.ttf', fontData(key));
    measure.addFont(key + '.ttf', f.name, 'bold');
  }
  const width = (t, fontName, size, cs) => {
    measure.setFont(fontName, 'bold');
    measure.setFontSize(size);
    return measure.getTextWidth(t) + cs * Math.max(0, t.length - 1);
  };
  for (const font of Object.keys(FONTS)) {
    for (const leftHanded of [false, true]) {
      const { pages } = await record(classic, { weekNumber: true, font, leftHanded, notesPages: 1, cover: false });
      let closest = Infinity, checked = 0;
      for (const page of pages) {
        const texts = page.map(box).filter(b => b && b.kind === 'text');
        const title = texts.find(b => /DAY \d\d \| /.test(b.str));
        const week = texts.find(b => b.str.startsWith('WEEK '));
        if (!title || !week) continue;
        const titleW = width(title.str, FONTS[font].name, 14.5, 1.8);
        const weekW = width(week.str, FONTS[font].name, 8, 1.2);
        // Right-handed: title on the left, label to its right. Left-handed: the other way round.
        const space = leftHanded ? title.x0 - (week.x0 + weekW) : week.x0 - (title.x0 + titleW);
        closest = Math.min(closest, space);
        checked++;
      }
      const who = `${font}${leftHanded ? ', left-handed' : ''}`;
      assert.equal(checked, 365 * 2, `${who}: every Daily Plan and Notes page has a title and a week number`);
      assert.ok(closest >= 8, `${who}: only ${closest.toFixed(1)} pt between the title and the week number`);
      t.diagnostic(`${who}: tightest gap ${closest.toFixed(1)} pt`);
    }
  }
});
