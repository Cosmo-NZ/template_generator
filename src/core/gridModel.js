// Editing rules for a page's layout grid: placing, moving and resizing blocks, plus validation
// for templates that are loaded or imported. Pure functions, no drawing or DOM.

import { BLOCK_KINDS } from './blocks.js';

/** The editable Daily Plan body: below the header and Plan/Notes button, down to the bottom margin. */
export function defaultGrid() {
  return {
    type: 'grid', id: 'layout', mirror: true,
    frame: { x: 36, y: 132, w: 468, bottom: 36 },
    columns: 12, rows: 24, gap: 16, rowGap: 12,
    // Starts as the classic arrangement: tasks and reminders on the left, schedule on the right.
    blocks: [
      { id: 'b1', kind: 'checklist', col: 0, row: 0, colSpan: 5, rowSpan: 19, title: 'TASKS' },
      { id: 'b2', kind: 'box', col: 0, row: 19, colSpan: 5, rowSpan: 5, title: 'REMINDERS' },
      { id: 'b3', kind: 'schedule', col: 5, row: 0, colSpan: 7, rowSpan: 24, title: 'SCHEDULE' }
    ]
  };
}

/** The template's editable grid on a page type, or null if that page has none. */
export function findGrid(template, pageType = 'dayPlan') {
  const list = template.pages && template.pages[pageType];
  return (list || []).find(el => el.type === 'grid') || null;
}

/**
 * A copy of the template whose Daily Plan body is an editable grid (the header and Plan/Notes
 * button are kept). Templates that already have a grid are copied unchanged.
 */
export function withEditableDayPlan(template) {
  const t = structuredClone(template);
  if (findGrid(t)) return t;
  const keep = t.pages.dayPlan.filter(el => el.include || el.type === 'pageToggle');
  t.pages.dayPlan = [...keep, defaultGrid()];
  t.name = 'My layout';
  t.description = 'A custom Daily Plan layout.';
  return t;
}

/**
 * A saved or imported custom layout, brought up to date: the current built-in template with the
 * layout's own Daily Plan grid in it. The editor only changes the grid, so everything else in a
 * saved copy is just an old snapshot of the built-in template; rebuilding means layouts saved
 * before a navigation change (like the week number) pick it up too.
 */
export function rebaseLayout(saved, base) {
  const fresh = withEditableDayPlan(base);
  const savedGrid = findGrid(saved);
  if (!savedGrid) return fresh;
  const grid = findGrid(fresh);
  Object.assign(grid, structuredClone({
    columns: savedGrid.columns, rows: savedGrid.rows, gap: savedGrid.gap, rowGap: savedGrid.rowGap,
    blocks: savedGrid.blocks
  }));
  if (saved.name) fresh.name = saved.name;
  return fresh;
}

// ---------- geometry rules ----------

const overlap = (a, b) =>
  a.col < b.col + b.colSpan && b.col < a.col + a.colSpan && a.row < b.row + b.rowSpan && b.row < a.row + a.rowSpan;

export const insideGrid = (grid, b) =>
  b.col >= 0 && b.row >= 0 && b.colSpan >= 1 && b.rowSpan >= 1 &&
  b.col + b.colSpan <= grid.columns && b.row + b.rowSpan <= grid.rows;

/**
 * True if `b` (a block or a proposed position) fits the grid without covering another block.
 * `except` is the block being moved — its id, or the block object itself — so it doesn't
 * collide with its own old position. Pass null to check against every block.
 */
export function canPlace(grid, b, except = b.id) {
  const skip = o => o === except || (except != null && o.id != null && o.id === except);
  return insideGrid(grid, b) && !grid.blocks.some(o => !skip(o) && overlap(o, b));
}

/** Move a block's top-left corner to (col, row), kept inside the grid. Doesn't check collisions. */
export function movedTo(grid, b, col, row) {
  return {
    ...b,
    col: Math.max(0, Math.min(grid.columns - b.colSpan, col)),
    row: Math.max(0, Math.min(grid.rows - b.rowSpan, row))
  };
}

/** Resize a block, kept between its type's minimum size and the grid's edge. Doesn't check collisions. */
export function resizedTo(grid, b, colSpan, rowSpan) {
  const [minC, minR] = (BLOCK_KINDS[b.kind] || {}).min || [1, 1];
  return {
    ...b,
    colSpan: Math.max(minC, Math.min(grid.columns - b.col, colSpan)),
    rowSpan: Math.max(minR, Math.min(grid.rows - b.row, rowSpan))
  };
}

/**
 * First free position for a new block of the given kind, scanning row by row. Tries the
 * kind's default size first, then smaller sizes down to its minimum. Null if nothing fits.
 */
export function findSpace(grid, kind) {
  const { size, min } = BLOCK_KINDS[kind];
  for (let h = size[1]; h >= min[1]; h--) {
    for (let w = size[0]; w >= min[0]; w--) {
      for (let row = 0; row + h <= grid.rows; row++) {
        for (let col = 0; col + w <= grid.columns; col++) {
          const b = { col, row, colSpan: w, rowSpan: h };
          if (canPlace(grid, b, null)) return b;
        }
      }
    }
  }
  return null;
}

/**
 * Placement for a new block dropped with its top-left corner at (col, row): its default size if
 * that fits there, otherwise the largest smaller size (down to its minimum) that does. Null if none fits.
 */
export function fitAt(grid, kind, col, row) {
  const { size, min } = BLOCK_KINDS[kind];
  for (let h = size[1]; h >= min[1]; h--) {
    for (let w = size[0]; w >= min[0]; w--) {
      const b = movedTo(grid, { col: 0, row: 0, colSpan: w, rowSpan: h }, col, row);
      if (canPlace(grid, b, null)) return b;
    }
  }
  return null;
}

/**
 * A block (or position) as it appears with the grid's columns mirrored, as left-handed users see
 * it. Mirroring twice gives the original, so the same call converts back. Layouts are always
 * stored unmirrored; the editor uses this to let people edit in the mirrored view.
 */
export const mirroredBlock = (grid, b) => ({ ...b, col: grid.columns - b.col - b.colSpan });

/** The grid as seen mirrored: same size and gaps, every block mirrored. */
export const mirroredGrid = grid => ({ ...grid, blocks: grid.blocks.map(b => mirroredBlock(grid, b)) });

export function nextBlockId(grid) {
  let n = grid.blocks.length + 1;
  while (grid.blocks.some(b => b.id === 'b' + n)) n++;
  return 'b' + n;
}

// ---------- validation ----------

const PAGE_TYPES = ['cover', 'month', 'dayPlan', 'dayNotes'];

/**
 * Checks a template is safe to render (for imported files and saved layouts).
 * @returns {string[]} problems found, in plain language; empty when the template is fine
 */
export function validateTemplate(t) {
  const errors = [];
  if (!t || typeof t !== 'object') return ['The file isn’t a planner template.'];
  if (t.schema !== 1) errors.push('This template was made for a different version of the generator.');
  if (!t.page || !(t.page.width > 0) || !(t.page.designHeight > 0)) errors.push('The template’s page size is missing.');
  if (!t.colors || typeof t.colors !== 'object') errors.push('The template’s colours are missing.');
  for (const type of PAGE_TYPES) {
    if (!Array.isArray(t.pages && t.pages[type])) errors.push(`The template has no ${type} page.`);
  }
  if (errors.length) return errors;

  for (const type of PAGE_TYPES) {
    for (const el of t.pages[type]) {
      if (el.include && !(t.parts && Array.isArray(t.parts[el.include]))) errors.push(`The ${type} page uses a missing part, “${el.include}”.`);
      if (el.type !== 'grid') continue;
      if (!(el.columns >= 1 && el.rows >= 1) || !Array.isArray(el.blocks)) { errors.push(`The ${type} page’s grid is incomplete.`); continue; }
      const ids = el.blocks.map(b => b.id).filter(id => id != null);
      if (new Set(ids).size !== ids.length) errors.push(`Two blocks on the ${type} page share the same id.`);
      el.blocks.forEach((b, i) => {
        const name = (BLOCK_KINDS[b.kind] && BLOCK_KINDS[b.kind].label) || `Block ${i + 1}`;
        if (!BLOCK_KINDS[b.kind]) errors.push(`The ${type} page has an unknown block type, “${b.kind}”.`);
        else if (!insideGrid(el, b)) errors.push(`${name} on the ${type} page goes outside the grid.`);
        else if (!canPlace(el, b, b)) errors.push(`${name} on the ${type} page overlaps another block.`);
      });
    }
  }
  return errors;
}
