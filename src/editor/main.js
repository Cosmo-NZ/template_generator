// Daily Plan layout editor: drag blocks from the palette onto the page's grid, move and resize
// them, and change their settings. The page underneath is the real renderer's output.

import { PAGE_SHAPES, TAB_POSITIONS, DEFAULT_OPTIONS, normalizeOptions } from '../core/settings.js';
import { BLOCK_KINDS, COMMON_SETTINGS, blockSettings } from '../core/blocks.js';
import {
  findGrid, withEditableDayPlan, rebaseLayout, canPlace, movedTo, resizedTo, findSpace, fitAt, nextBlockId, validateTemplate,
  mirroredBlock, mirroredGrid
} from '../core/gridModel.js';
import { blockFrame } from '../render/grid.js';
import { resolveFrame, tabLayout } from '../render/layout.js';
import { pageElements } from '../render/renderPage.js';
import { pageSize } from '../render/buildPlanner.js';
import { renderPreview } from '../app/preview.js';
import { ensureWebFont } from '../app/fonts.js';
import { loadCustomTemplate, saveCustomTemplate, loadThemeChoice, saveThemeChoice, loadViewChoices, saveViewChoices } from '../app/storage.js';
import { THEMES, DEFAULT_THEME, ROLE_NAMES, applyTheme } from '../core/themes.js';

const CSS_WIDTH = 450;                       // displayed page width in pixels
// Colour roles offered for block titles and lines. Blocks store the role, so they follow the theme.
const SWATCH_ROLES = ['ink', 'muted', 'accent', 'rule', 'faint', 'highlight', 'tab'];
const colorName = key => ROLE_NAMES[key] || key;
const DRAG_THRESHOLD = 4;                    // pixels before a press on the palette becomes a drag
const $ = id => document.getElementById(id);

let classic;                                 // the built-in template, for "Reset to classic"
let t;                                       // the template being edited
let grid;                                    // its Daily Plan grid (inside t)
let selectedId = null;
// How the page is shown; shared with the generator (see loadViewChoices).
let view = normalizeOptions({ ...DEFAULT_OPTIONS, theme: DEFAULT_THEME });
let geo;                                     // current page geometry, in points and pixels
const undoStack = [], redoStack = [];

// ---------- geometry ----------

function computeGeometry() {
  const { width, height } = pageSize(t, view.pageShape);
  const env = { pageWidth: width, pageHeight: height, template: t, options: view };
  // The grid moves with the month tabs, exactly as renderPage places it.
  const tabsEl = pageElements(t, 'dayPlan').find(el => el.type === 'monthTabs');
  const chrome = tabsEl ? tabLayout(env, tabsEl) : null;
  const frame = resolveFrame(grid, { ...env, chrome }, {});
  const scale = CSS_WIDTH / width;
  geo = {
    scale, frame,
    colPx: (frame.w + grid.gap) / grid.columns * scale,
    rowPx: (frame.h + grid.rowGap) / grid.rows * scale
  };
}

// Layouts are stored right-handed. In the left-handed view the columns are mirrored, so the
// editor works on a mirrored copy of the grid ("screen" positions, what you see) and mirrors each
// change back before storing it. Mirroring twice gives the original, so one function does both.
const mirroredView = () => geo.frame.mirrored;
const onScreen = b => (mirroredView() ? mirroredBlock(grid, b) : b);
const toStored = onScreen;
const screenGrid = () => (mirroredView() ? mirroredGrid(grid) : grid);

const pxBox = f => ({ left: f.x * geo.scale + 'px', top: f.y * geo.scale + 'px', width: f.w * geo.scale + 'px', height: f.h * geo.scale + 'px' });

/** Grid cell under a point on screen, and whether the point is over the grid at all. */
function cellAt(clientX, clientY) {
  const r = $('overlay').getBoundingClientRect();
  const x = clientX - r.left - geo.frame.x * geo.scale;
  const y = clientY - r.top - geo.frame.y * geo.scale;
  return {
    col: Math.floor(x / geo.colPx), row: Math.floor(y / geo.rowPx),
    inside: x >= 0 && y >= 0 && x < geo.frame.w * geo.scale && y < geo.frame.h * geo.scale
  };
}

// ---------- state changes ----------

const selected = () => grid.blocks.find(b => b.id === selectedId) || null;

function pushUndo() {
  undoStack.push(JSON.stringify(t));
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
}

/** Apply an edit: snapshot for undo, change, save, redraw. */
function commit(change, { panel = false, focus = false } = {}) {
  pushUndo();
  change();
  persist();
  render({ panel, focus });
}

function restore(json) {
  t = JSON.parse(json);
  grid = findGrid(t);
  if (!selected()) selectedId = null;
  persist();
  render({ panel: true });
}
function undo() { if (!undoStack.length) return; redoStack.push(JSON.stringify(t)); restore(undoStack.pop()); }
function redo() { if (!redoStack.length) return; undoStack.push(JSON.stringify(t)); restore(redoStack.pop()); }

function persist() {
  const ok = saveCustomTemplate(t);
  const s = $('saveStatus');
  s.classList.toggle('error', !ok);
  s.textContent = ok ? 'Saved in this browser' : 'Couldn’t save: this browser is blocking storage. Use Export to keep your layout.';
}

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---------- drawing ----------

function render({ panel = false, focus = false } = {}) {
  computeGeometry();
  renderCanvas();
  renderOverlay(focus);
  if (panel) renderPanel();
  $('undoBtn').disabled = !undoStack.length;
  $('redoBtn').disabled = !redoStack.length;
}

function renderCanvas() {
  renderPreview($('pageCanvas'), {
    template: t,
    options: view,
    pageType: 'dayPlan', cssWidth: CSS_WIDTH
  });
}

function describeBlock(b) {
  const title = blockSettings(b).title;
  const s = onScreen(b);                       // describe what's on screen
  return `${BLOCK_KINDS[b.kind].label}${title ? ' “' + title + '”' : ''}: ${s.colSpan} columns wide, ${s.rowSpan} rows tall, ` +
    `starting at column ${s.col + 1}, row ${s.row + 1}`;
}

function guides() {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.classList.add('guides');
  Object.assign(svg.style, pxBox(geo.frame));
  const gapPx = grid.gap * geo.scale;
  for (let c = 0; c < grid.columns; c++) {
    const r = document.createElementNS(svgNS, 'rect');
    r.setAttribute('x', c * geo.colPx); r.setAttribute('y', 0);
    r.setAttribute('width', Math.max(0, geo.colPx - gapPx)); r.setAttribute('height', geo.frame.h * geo.scale);
    r.setAttribute('fill', 'rgba(159, 190, 221, 0.10)');
    svg.appendChild(r);
  }
  for (let i = 1; i < grid.rows; i++) {
    const y = i * geo.rowPx - grid.rowGap * geo.scale / 2;
    const l = document.createElementNS(svgNS, 'line');
    l.setAttribute('x1', 0); l.setAttribute('x2', geo.frame.w * geo.scale);
    l.setAttribute('y1', y); l.setAttribute('y2', y);
    l.setAttribute('stroke', 'rgba(159, 190, 221, 0.35)'); l.setAttribute('stroke-dasharray', '2 3');
    svg.appendChild(l);
  }
  return svg;
}

function renderOverlay(focus) {
  const ov = $('overlay');
  ov.innerHTML = '';
  ov.appendChild(guides());
  for (const b of grid.blocks) {
    const el = document.createElement('div');
    el.className = 'block' + (b.id === selectedId ? ' selected' : '');
    el.dataset.id = b.id;
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-pressed', String(b.id === selectedId));
    el.setAttribute('aria-label', describeBlock(b));
    Object.assign(el.style, pxBox(blockFrame(geo.frame, grid, onScreen(b))));
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = BLOCK_KINDS[b.kind].label;
    const handle = document.createElement('span');
    handle.className = 'handle';
    handle.setAttribute('aria-hidden', 'true');
    el.append(tag, handle);
    ov.appendChild(el);
  }
  if (focus && selectedId) {
    const el = ov.querySelector(`[data-id="${selectedId}"]`);
    if (el) el.focus();
  }
}

/** Outline of a proposed position (in screen columns). */
function showGhost(b, ok) {
  let g = $('overlay').querySelector('.ghost');
  if (!g) { g = document.createElement('div'); g.className = 'ghost'; $('overlay').appendChild(g); }
  g.classList.toggle('bad', !ok);
  Object.assign(g.style, pxBox(blockFrame(geo.frame, grid, b)));
}
function hideGhost() { const g = $('overlay').querySelector('.ghost'); if (g) g.remove(); }

// ---------- settings panel ----------

let textEditOpen = false;   // a run of typing in one text field is a single undo step

function settingField(def, value, b) {
  const wrap = document.createElement('div');
  wrap.className = 'field' + (def.type === 'checkbox' ? ' check' : '');
  const id = 'set-' + def.key;
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = def.label;

  if (def.type === 'text') {
    const input = document.createElement('input');
    input.type = 'text'; input.id = id; input.value = value ?? '';
    input.addEventListener('focus', () => { textEditOpen = false; });
    input.addEventListener('input', () => {
      if (!textEditOpen) { pushUndo(); textEditOpen = true; }
      b[def.key] = input.value;
      persist();
      renderCanvas();
      const el = $('overlay').querySelector(`[data-id="${b.id}"]`);
      if (el) el.setAttribute('aria-label', describeBlock(b));
      $('undoBtn').disabled = false;
    });
    input.addEventListener('change', () => { textEditOpen = false; });
    wrap.append(label, input);
    if (def.hint) { const h = document.createElement('p'); h.className = 'field-hint'; h.textContent = def.hint; wrap.appendChild(h); }
  } else if (def.type === 'select') {
    const sel = document.createElement('select');
    sel.id = id;
    for (const [v, text] of def.options) {
      const o = document.createElement('option');
      o.value = String(v); o.textContent = text;
      if (v === value) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => {
      const [v] = def.options.find(([ov]) => String(ov) === sel.value);
      commit(() => { b[def.key] = v; });
    });
    wrap.append(label, sel);
  } else if (def.type === 'checkbox') {
    const box = document.createElement('input');
    box.type = 'checkbox'; box.id = id; box.checked = !!value;
    box.addEventListener('change', () => commit(() => { b[def.key] = box.checked; }));
    wrap.append(box, label);
  } else if (def.type === 'color') {
    label.removeAttribute('for');
    label.id = id;
    const row = document.createElement('div');
    row.className = 'swatches';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-labelledby', id);
    const colors = applyTheme(t, view.theme).colors;
    for (const name of SWATCH_ROLES.filter(r => r in colors)) {
      const hex = colors[name];
      const sw = document.createElement('button');
      sw.type = 'button'; sw.className = 'swatch';
      sw.style.background = hex;
      sw.title = colorName(name);
      sw.dataset.color = name;
      sw.setAttribute('aria-label', colorName(name));
      sw.setAttribute('aria-pressed', String(name === value));
      sw.addEventListener('click', () => {
        commit(() => { b[def.key] = name; }, { panel: true });
        // The panel was rebuilt; keep keyboard focus on the swatch just chosen.
        $('props').querySelector(`[aria-labelledby="${id}"] [data-color="${name}"]`)?.focus();
      });
      row.appendChild(sw);
    }
    wrap.append(label, row);
  }
  return wrap;
}

function renderPanel() {
  const box = $('props');
  box.innerHTML = '';
  const b = selected();
  if (!b) {
    $('propsTitle').textContent = 'Block settings';
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Select a block on the page to change it, or drag a new one from Blocks.';
    box.appendChild(p);
    return;
  }
  const kind = BLOCK_KINDS[b.kind];
  $('propsTitle').textContent = kind.label;
  const s = blockSettings(b);
  for (const def of [...COMMON_SETTINGS, ...kind.settings]) box.appendChild(settingField(def, s[def.key], b));
  if (b.kind === 'schedule') {
    const note = document.createElement('p');
    note.className = 'props-note';
    note.textContent = 'The schedule’s hours and interval come from the Daily Pages settings in the generator.';
    box.appendChild(note);
  }
  const actions = document.createElement('div');
  actions.className = 'props-actions';
  const remove = document.createElement('button');
  remove.type = 'button'; remove.className = 'btn danger';
  remove.textContent = 'Remove block';
  remove.addEventListener('click', () => removeBlock(b.id));
  actions.appendChild(remove);
  box.appendChild(actions);
}

// ---------- block actions ----------

function select(id, { focus = false } = {}) {
  if (selectedId === id) return;
  selectedId = id;
  renderOverlay(focus);
  renderPanel();
}

/** Add a block at `place`, given in screen columns. */
function addBlock(kind, place) {
  commit(() => {
    const id = nextBlockId(grid);
    grid.blocks.push({ id, kind, ...toStored(place), title: BLOCK_KINDS[kind].defaults.title });
    selectedId = id;
  }, { panel: true });
  toast(`Added ${BLOCK_KINDS[kind].label.toLowerCase()}.`);
}

function addAtFreeSpace(kind) {
  const place = findSpace(screenGrid(), kind);     // first free space as you read the page
  if (!place) { toast('There’s no free space on the page. Make a block smaller or remove one first.'); return; }
  addBlock(kind, place);
}

function removeBlock(id) {
  const b = grid.blocks.find(x => x.id === id);
  if (!b) return;
  commit(() => { grid.blocks = grid.blocks.filter(x => x.id !== id); selectedId = null; }, { panel: true });
  toast(`Removed ${BLOCK_KINDS[b.kind].label.toLowerCase()}. Use Undo to bring it back.`);
}

/**
 * Move or resize by whole cells, in the direction the arrow points on screen; refuses moves that
 * would overlap or leave the grid.
 */
function nudge(b, dCol, dRow, resize) {
  const sg = screenGrid(), s = onScreen(b);
  const next = resize ? resizedTo(sg, s, s.colSpan + dCol, s.rowSpan + dRow) : movedTo(sg, s, s.col + dCol, s.row + dRow);
  if (next.col === s.col && next.row === s.row && next.colSpan === s.colSpan && next.rowSpan === s.rowSpan) return;
  if (!canPlace(sg, next)) { toast('Another block is in the way.'); return; }
  commit(() => Object.assign(b, toStored(next)), { focus: true });
}

// ---------- pointer interaction ----------

let drag = null;

function onBlockPointerDown(e) {
  if (e.button !== 0) return;
  const el = e.target.closest('.block');
  if (!el) {                                  // pressed on empty grid: deselect
    if (selectedId) { selectedId = null; renderOverlay(false); renderPanel(); }
    return;
  }
  const b = grid.blocks.find(x => x.id === el.dataset.id);
  e.preventDefault();
  select(b.id);
  // orig and candidate are screen positions; the block is only changed on drop.
  drag = { mode: e.target.closest('.handle') ? 'resize' : 'move', block: b, orig: onScreen(b), sg: screenGrid(), start: cellAt(e.clientX, e.clientY) };
  $('overlay').setPointerCapture(e.pointerId);
}

function onOverlayPointerMove(e) {
  if (!drag || drag.mode === 'add') return;
  const c = cellAt(e.clientX, e.clientY);
  const dc = c.col - drag.start.col, dr = c.row - drag.start.row;
  const o = drag.orig, sg = drag.sg;
  drag.candidate = drag.mode === 'move' ? movedTo(sg, o, o.col + dc, o.row + dr) : resizedTo(sg, o, o.colSpan + dc, o.rowSpan + dr);
  drag.ok = canPlace(sg, drag.candidate);
  showGhost(drag.candidate, drag.ok);
}

function onOverlayPointerUp() {
  if (!drag || drag.mode === 'add') return;
  const { block, orig, candidate, ok } = drag;
  drag = null;
  hideGhost();
  if (!candidate) { $('overlay').querySelector(`[data-id="${block.id}"]`)?.focus(); return; }
  const changed = ['col', 'row', 'colSpan', 'rowSpan'].some(k => candidate[k] !== orig[k]);
  if (!changed) return;
  if (!ok) { toast('Another block is in the way.'); return; }
  commit(() => Object.assign(block, toStored(candidate)), { focus: true });
}

function onPalettePointerDown(e) {
  const item = e.target.closest('.palette-item');
  if (!item || e.button !== 0) return;
  e.preventDefault();
  item.setPointerCapture(e.pointerId);
  drag = { mode: 'add', kind: item.dataset.kind, x: e.clientX, y: e.clientY, moved: false, chip: null };
}

function onPalettePointerMove(e) {
  if (!drag || drag.mode !== 'add') return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_THRESHOLD) return;
  if (!drag.moved) {
    drag.moved = true;
    drag.chip = document.createElement('div');
    drag.chip.className = 'drag-chip';
    drag.chip.textContent = BLOCK_KINDS[drag.kind].label;
    document.body.appendChild(drag.chip);
  }
  drag.chip.style.left = e.clientX + 'px';
  drag.chip.style.top = e.clientY + 'px';
  const c = cellAt(e.clientX, e.clientY);
  const sg = screenGrid();
  drag.place = c.inside ? fitAt(sg, drag.kind, c.col, c.row) : null;
  if (!c.inside) { hideGhost(); return; }
  const [w, h] = BLOCK_KINDS[drag.kind].size;
  showGhost(drag.place || movedTo(sg, { col: 0, row: 0, colSpan: w, rowSpan: h }, c.col, c.row), !!drag.place);
}

function onPalettePointerUp(e) {
  if (!drag || drag.mode !== 'add') return;
  const { kind, moved, place, chip } = drag;
  drag = null;
  if (chip) chip.remove();
  hideGhost();
  if (!moved) { addAtFreeSpace(kind); return; }
  if (!cellAt(e.clientX, e.clientY).inside) return;               // dropped off the page: cancel
  if (!place) { toast('There isn’t room there. Try a free space, or make a block smaller first.'); return; }
  addBlock(kind, place);
}

function onPaletteCancel() {
  if (drag && drag.mode === 'add') { if (drag.chip) drag.chip.remove(); hideGhost(); drag = null; }
}

// ---------- keyboard ----------

function onOverlayKeyDown(e) {
  const el = e.target.closest('.block');
  if (!el) return;
  const b = grid.blocks.find(x => x.id === el.dataset.id);
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[e.key]) {
    e.preventDefault();
    if (selectedId !== b.id) select(b.id, { focus: true });
    nudge(b, ...arrows[e.key], e.shiftKey);
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    removeBlock(b.id);
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    select(b.id, { focus: true });
  } else if (e.key === 'Escape') {
    selectedId = null;
    renderOverlay(false);
    renderPanel();
  }
}

function onGlobalKeyDown(e) {
  if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
  if (e.target.closest('input, select, textarea')) return;          // let text fields undo their own typing
  e.preventDefault();
  if (e.shiftKey) redo(); else undo();
}

// ---------- import, export, reset ----------

function exportLayout() {
  const blob = new Blob([JSON.stringify(t, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'planner-layout.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importLayout(file) {
  let parsed;
  try { parsed = JSON.parse(await file.text()); } catch (e) { toast('That file isn’t a layout file (it isn’t valid JSON).'); return; }
  const errors = validateTemplate(parsed);
  if (errors.length) { toast('That layout can’t be used: ' + errors[0]); return; }
  commit(() => { t = rebaseLayout(parsed, classic); grid = findGrid(t); selectedId = null; }, { panel: true });
  toast('Layout imported. Use Undo to go back to the previous one.');
}

function resetLayout() {
  commit(() => { t = withEditableDayPlan(classic); grid = findGrid(t); selectedId = null; }, { panel: true });
  toast('Reset to the classic layout. Use Undo to get yours back.');
}

// ---------- start ----------

function buildPalette() {
  const pal = $('palette');
  for (const [kind, k] of Object.entries(BLOCK_KINDS)) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'palette-item';
    item.dataset.kind = kind;
    item.setAttribute('aria-label', `Add ${k.label.toLowerCase()}: ${k.hint}`);
    const name = document.createElement('strong'); name.textContent = k.label;
    const hint = document.createElement('span'); hint.textContent = k.hint;
    item.append(name, hint);
    pal.appendChild(item);
  }
  pal.addEventListener('pointerdown', onPalettePointerDown);
  pal.addEventListener('pointermove', onPalettePointerMove);
  pal.addEventListener('pointerup', onPalettePointerUp);
  pal.addEventListener('pointercancel', onPaletteCancel);
  // Keyboard users add blocks with Enter/Space (a click without a pointer press).
  pal.addEventListener('click', e => {
    const item = e.target.closest('.palette-item');
    if (item && e.detail === 0) addAtFreeSpace(item.dataset.kind);
  });
}

async function start() {
  try {
    const res = await fetch('templates/classic.json', { cache: 'no-cache' });   // always check for an updated template
    if (!res.ok) throw new Error(`couldn't load templates/classic.json (${res.status})`);
    classic = await res.json();
  } catch (err) {
    toast('The editor couldn’t start: ' + err.message);
    return;
  }
  const saved = loadCustomTemplate();
  t = saved ? rebaseLayout(saved, classic) : withEditableDayPlan(classic);
  grid = findGrid(t);
  $('saveStatus').textContent = saved ? 'Saved in this browser' : 'Changes save automatically';

  // Open showing the page as the generator was last set to make it.
  view = normalizeOptions({ ...view, ...loadViewChoices() });
  const addOptions = (sel, entries, current) => {
    for (const [key, text] of entries) {
      const o = document.createElement('option');
      o.value = key; o.textContent = text;
      if (key === current) o.selected = true;
      sel.appendChild(o);
    }
  };
  /** Change how the page is shown, remember it for the generator too, and redraw. */
  const setView = change => { view = normalizeOptions({ ...view, ...change }); saveViewChoices(view); render(); };
  addOptions($('shapeSelect'), Object.entries(PAGE_SHAPES).map(([k, s]) => [k, s.option]), view.pageShape);
  addOptions($('tabSelect'), Object.entries(TAB_POSITIONS), view.tabPosition);
  $('lhPreview').checked = view.leftHanded;
  $('weekPreview').checked = view.weekNumber;
  $('shapeSelect').addEventListener('change', () => setView({ pageShape: $('shapeSelect').value }));
  $('tabSelect').addEventListener('change', () => setView({ tabPosition: $('tabSelect').value }));
  $('weekPreview').addEventListener('change', () => setView({ weekNumber: $('weekPreview').checked }));
  $('lhPreview').addEventListener('change', () => setView({ leftHanded: $('lhPreview').checked }));

  const savedTheme = loadThemeChoice();
  if (THEMES[savedTheme]) view.theme = savedTheme;
  for (const [key, th] of Object.entries(THEMES)) {
    const o = document.createElement('option');
    o.value = key; o.textContent = th.label;
    if (key === view.theme) o.selected = true;
    $('themeSelect').appendChild(o);
  }
  $('themeSelect').addEventListener('change', () => {
    view = { ...view, theme: $('themeSelect').value };
    saveThemeChoice(view.theme);
    render({ panel: true });       // swatches show the new theme's colours
  });

  const ov = $('overlay');
  ov.addEventListener('pointerdown', onBlockPointerDown);
  ov.addEventListener('pointermove', onOverlayPointerMove);
  ov.addEventListener('pointerup', onOverlayPointerUp);
  ov.addEventListener('pointercancel', () => { drag = null; hideGhost(); });
  ov.addEventListener('keydown', onOverlayKeyDown);
  document.addEventListener('keydown', onGlobalKeyDown);

  $('undoBtn').addEventListener('click', undo);
  $('redoBtn').addEventListener('click', redo);
  $('exportBtn').addEventListener('click', exportLayout);
  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('importFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importLayout(f); });
  $('resetBtn').addEventListener('click', resetLayout);

  buildPalette();
  try { await ensureWebFont('ptsans'); } catch (e) { /* fall back to the system font */ }
  render({ panel: true });
}

start();
