// Tests for the layout grid: geometry, editing rules, validation, and rendering every block type.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jsPDF } from 'jspdf';
import { makeRecordingJsPDF } from './helpers/recorder.js';
import { buildPlanner } from '../src/render/buildPlanner.js';
import { blockFrame } from '../src/render/grid.js';
import { BLOCK_KINDS } from '../src/core/blocks.js';
import { FONTS, normalizeOptions, PAGE_SHAPES } from '../src/core/settings.js';
import {
  defaultGrid, findGrid, withEditableDayPlan, rebaseLayout, canPlace, movedTo, resizedTo, findSpace, fitAt, nextBlockId, validateTemplate,
  mirroredBlock, mirroredGrid
} from '../src/core/gridModel.js';
import { resolveFrame, tabLayout } from '../src/render/layout.js';
import { pageElements } from '../src/render/renderPage.js';
import { pageSize } from '../src/render/buildPlanner.js';

const root = new URL('../', import.meta.url);
const classic = JSON.parse(readFileSync(new URL('templates/classic.json', root), 'utf8'));
const fontData = key => readFileSync(new URL(`assets/fonts/pdf/${FONTS[key].file}`, root)).toString('base64');

async function record(template, overrides = {}) {
  const options = normalizeOptions(overrides);
  const rec = makeRecordingJsPDF(jsPDF);
  await buildPlanner({ jsPDF: rec.RecordingJsPDF, template, options, fontData: fontData(options.font) });
  return rec.docs[0];
}
const count = (page, prefix) => page.filter(s => s.startsWith(prefix)).length;

// ---------- geometry ----------

test('grid geometry: blocks tile the frame with the gaps between them', () => {
  const g = defaultGrid();
  const frame = { x: 36, y: 132, w: 468, h: 720 - 132 - 36 };
  const [tasks, reminders, sched] = g.blocks.map(b => blockFrame(frame, g, b));
  assert.equal(tasks.x, 36);
  assert.equal(tasks.y, 132);
  assert.ok(Math.abs(sched.x + sched.w - 504) < 1e-9, 'schedule reaches the right margin');
  assert.ok(Math.abs(sched.x - (tasks.x + tasks.w) - 16) < 1e-9, '16 pt between columns');
  assert.ok(Math.abs(sched.y + sched.h - 684) < 1e-9, 'schedule reaches the bottom margin');
  assert.ok(Math.abs(reminders.y - (tasks.y + tasks.h) - 12) < 1e-9, '12 pt between rows');
});

test('grid geometry: left-handed mirrors columns', () => {
  const g = defaultGrid();
  const frame = { x: 36, y: 132, w: 468, h: 552 };
  const tasks = blockFrame(frame, g, g.blocks[0], true);
  const sched = blockFrame(frame, g, g.blocks[2], true);
  assert.ok(Math.abs(tasks.x + tasks.w - 504) < 1e-9, 'tasks move to the right margin');
  assert.equal(sched.x, 36, 'schedule moves to the left margin');
});

// ---------- editing rules ----------

test('editing rules: collisions, moving, resizing and finding space', () => {
  const g = defaultGrid();
  const [tasks, , sched] = g.blocks;
  assert.ok(canPlace(g, tasks), 'a block fits in its own place');
  assert.ok(!canPlace(g, { ...tasks, colSpan: 6 }), 'widening tasks would cover the schedule');
  assert.ok(!canPlace(g, { ...sched, col: 8 }), 'moving off the right edge is rejected');
  assert.deepEqual(movedTo(g, sched, 99, -5), { ...sched, col: 5, row: 0 }, 'moves are kept inside the grid');
  const shrunk = resizedTo(g, tasks, 0, 0);
  assert.deepEqual([shrunk.colSpan, shrunk.rowSpan], BLOCK_KINDS.checklist.min, 'resizing stops at the minimum size');
  assert.equal(findSpace(g, 'lined'), null, 'the default layout is full');
  const roomy = { ...g, blocks: [sched] };
  assert.deepEqual(findSpace(roomy, 'lined'), { col: 0, row: 0, colSpan: 5, rowSpan: 8 }, 'shrinks to fit the free space');
  assert.equal(nextBlockId(g), 'b4');
});

test('editing rules: dropping a block shrinks it to fit the space at that spot', () => {
  const g = { ...defaultGrid(), blocks: [defaultGrid().blocks[2]] };   // only the schedule (columns 6–12)
  assert.deepEqual(fitAt(g, 'lined', 0, 0), { col: 0, row: 0, colSpan: 5, rowSpan: 8 }, 'narrowed to the 5 free columns');
  assert.deepEqual(fitAt(g, 'tracker', 3, 22), { col: 3, row: 21, colSpan: 2, rowSpan: 3 },
    'moved up to stay inside the grid, and narrowed to the 2 columns free beside the schedule');
  assert.equal(fitAt(g, 'checklist', 6, 0), null, 'no room inside the schedule');
});

test('editing left-handed: the mirrored view matches the page, and edits map back', () => {
  const g = defaultGrid();
  const frame = { x: 36, y: 132, w: 468, h: 552 };
  for (const b of g.blocks) {
    assert.deepEqual(blockFrame(frame, g, mirroredBlock(g, b)), blockFrame(frame, g, b, true), 'drawn where the left-handed page puts it');
    assert.deepEqual(mirroredBlock(g, mirroredBlock(g, b)), b, 'mirroring twice gives the original');
  }
  const screen = mirroredGrid(g);
  const [tasks, , sched] = screen.blocks;
  assert.equal(sched.col, 0, 'the schedule is on the left in the mirrored view');
  assert.equal(tasks.col, 7);

  // Widening the schedule by dragging its handle (on screen: to the right) would cover the tasks.
  assert.ok(!canPlace(screen, resizedTo(screen, sched, 8, 24)));
  // Shrinking it on screen keeps its left (outer) edge; stored, that's the page's right edge.
  const stored = mirroredBlock(g, resizedTo(screen, sched, 5, 24));
  assert.deepEqual(stored, { ...g.blocks[2], col: 7, colSpan: 5 });
  assert.ok(canPlace(g, stored), 'still a valid right-handed layout');

  // A new block dropped at the top-left of the mirrored page is stored at the top-right.
  const roomy = { ...g, blocks: [g.blocks[0]] };                  // only tasks, columns 1–5
  const place = fitAt(mirroredGrid(roomy), 'lined', 0, 0);
  assert.deepEqual(place, { col: 0, row: 0, colSpan: 6, rowSpan: 8 });
  assert.deepEqual(mirroredBlock(roomy, place), { col: 6, row: 0, colSpan: 6, rowSpan: 8 });
});

test('editor geometry: the grid moves with the month tabs exactly as the PDF draws it', async () => {
  const t = withEditableDayPlan(classic);
  const tasksY = page => +page.find(s => s.startsWith('text "TASKS"')).match(/@[-\d.]+,([-\d.]+)/)[1];
  const gridFrame = options => {                    // as src/editor/main.js computes it
    const { width, height } = pageSize(t, options.pageShape);
    const env = { pageWidth: width, pageHeight: height, template: t, options };
    const chrome = tabLayout(env, pageElements(t, 'dayPlan').find(el => el.type === 'monthTabs'));
    return resolveFrame(findGrid(t), { ...env, chrome }, {});
  };
  const topOptions = normalizeOptions({ notesPages: 1, cover: false });
  const top = gridFrame(topOptions);
  const topY = tasksY((await record(t, topOptions)).pages[1]);
  for (const tabPosition of ['bottom', 'left', 'right']) for (const pageShape of Object.keys(PAGE_SHAPES)) {
    const options = normalizeOptions({ notesPages: 1, cover: false, tabPosition, pageShape });
    const f = gridFrame(options);
    const y = tasksY((await record(t, options)).pages[1]);
    assert.ok(Math.abs((y - topY) - (f.y - top.y)) < 1e-6, `${tabPosition} ${pageShape}: title moves with the grid`);
    assert.ok(f.y < top.y, 'the grid moves up into the space');
  }
});

// ---------- validation ----------

test('validation: built-in templates are valid; broken ones are explained', () => {
  assert.deepEqual(validateTemplate(classic), []);
  const editable = withEditableDayPlan(classic);
  assert.deepEqual(validateTemplate(editable), []);
  assert.ok(findGrid(editable), 'editable copy has a grid');
  assert.equal(findGrid(classic), null, 'the original is untouched');

  const broken = structuredClone(editable);
  const grid = findGrid(broken);
  grid.blocks = [
    { kind: 'checklist', col: 0, row: 0, colSpan: 6, rowSpan: 6 },       // no ids, overlapping
    { kind: 'lined', col: 3, row: 3, colSpan: 6, rowSpan: 6 },
    { kind: 'sparkles', col: 0, row: 10, colSpan: 2, rowSpan: 2 },
    { kind: 'box', col: 10, row: 0, colSpan: 4, rowSpan: 2 }
  ];
  const errors = validateTemplate(broken);
  assert.ok(errors.some(e => /overlaps/.test(e)), 'overlap without ids is caught');
  assert.ok(errors.some(e => /unknown block type/.test(e)));
  assert.ok(errors.some(e => /outside the grid/.test(e)));
  assert.ok(validateTemplate({ schema: 2 }).length > 0);
  assert.ok(validateTemplate(null).length > 0);
});

test('saved layouts are rebuilt on the current template, keeping only their grid', async () => {
  // A layout saved before the week-number feature: its copy of the header has no week label.
  const old = structuredClone(classic);
  old.parts.dayHeader = old.parts.dayHeader.filter(el => el.when !== 'weekNumber');
  const saved = withEditableDayPlan(old);
  const g = findGrid(saved);
  g.blocks = [
    { id: 'b1', kind: 'tracker', col: 0, row: 0, colSpan: 6, rowSpan: 4, title: 'HABITS', count: 6 },
    { id: 'b2', kind: 'lined', col: 6, row: 0, colSpan: 6, rowSpan: 24 }
  ];
  saved.name = 'Marc’s layout';

  const rebased = rebaseLayout(saved, classic);
  assert.deepEqual(validateTemplate(rebased), []);
  assert.deepEqual(findGrid(rebased).blocks, g.blocks, 'the grid is kept exactly');
  assert.notEqual(findGrid(rebased).blocks, g.blocks, '…as a copy, not shared');
  assert.equal(rebased.name, 'Marc’s layout');
  assert.deepEqual(rebased.parts, classic.parts, 'the header comes from the current template');

  const page = (await record(rebased, { weekNumber: true, notesPages: 1, cover: false })).pages[1];
  assert.ok(page.some(s => s.startsWith('text "WEEK 01"')), 'the week number now shows on the old layout');
  assert.ok(page.some(s => s.startsWith('text "HABITS"')), 'with the saved blocks');

  assert.deepEqual(findGrid(rebaseLayout(classic, classic)).blocks, defaultGrid().blocks, 'no grid saved: the default layout');
});

// ---------- rendering ----------

test('rendering: the default editable layout matches the classic Daily Plan’s rows', async () => {
  const editable = withEditableDayPlan(classic);
  const [a, b] = [await record(classic), await record(editable)];
  assert.equal(b.pages.length, a.pages.length);
  const jan1 = 2;                                   // cover, January calendar, 1 January
  assert.equal(count(b.pages[jan1], 'rect '), count(a.pages[jan1], 'rect '), 'same task boxes plus reminders box');
  assert.equal(count(b.pages[jan1], 'text "08:30"'), 1);
  // Everything outside the Daily Plan pages is identical.
  for (let p = 0; p < a.pages.length; p++) {
    if (!/text "DAILY NOTES"/.test(a.pages[p].join('\n'))) assert.deepEqual(b.pages[p], a.pages[p], `page ${p + 1}`);
  }
});

test('rendering: every block type draws in every page shape and hand', async () => {
  const t = withEditableDayPlan(classic);
  const g = findGrid(t);
  const kinds = Object.keys(BLOCK_KINDS);
  g.blocks = kinds.map((kind, i) => ({                // two columns of four blocks, each 6 × 6
    id: 'k' + i, kind, col: (i % 2) * 6, row: Math.floor(i / 2) * 6, colSpan: 6, rowSpan: 6
  }));
  assert.deepEqual(validateTemplate(t), []);
  for (const pageShape of Object.keys(PAGE_SHAPES)) {
    for (const leftHanded of [false, true]) {
      const doc = await record(t, { pageShape, leftHanded, notesPages: 1, cover: false });
      const page = doc.pages[1];                     // January calendar is page 1; 1 January is page 2
      assert.ok(page.some(s => s.startsWith('circle ')), 'tracker circles');
      assert.ok(page.some(s => s.startsWith('text "BREAKFAST"')), 'labelled lines');
      assert.ok(page.some(s => s.startsWith('text "3"')), 'numbered list');
      assert.ok(count(page, 'rect ') > 100, 'dot grid');
      assert.ok(page.some(s => s.startsWith('text "SCHEDULE"')), 'schedule title');
    }
  }
});

test('rendering: blocks without a title and with options switched off', async () => {
  const t = withEditableDayPlan(classic);
  const g = findGrid(t);
  g.blocks = [{ id: 'a', kind: 'schedule', col: 0, row: 0, colSpan: 12, rowSpan: 24, title: '', halfLines: false }];
  const doc = await record(t, { notesPages: 1, cover: false });
  const page = doc.pages[1];
  const dashed = page.filter(s => s.startsWith('line ') && s.includes('dash=[2,2]'));
  assert.equal(dashed.length, 2, 'only the two vertical guides are dashed');
  assert.ok(!page.some(s => s.startsWith('text "SCHEDULE"')), 'no title');
});
