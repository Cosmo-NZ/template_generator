// Wires the settings form to the live preview and the PDF builder.

import { PAGE_SHAPES, FONTS, TAB_POSITIONS, DEFAULT_OPTIONS, normalizeOptions, ptToIn } from '../core/settings.js';
import { fmtMins, daysInYear } from '../core/calendar.js';
import { planPages } from '../core/pagePlan.js';
import { buildPlanner } from '../render/buildPlanner.js';
import { renderPreview } from './preview.js';
import { fontBase64, ensureWebFont } from './fonts.js';
import { loadCustomTemplate, CUSTOM_TEMPLATE_KEY, loadThemeChoice, saveThemeChoice, loadViewChoices, saveViewChoices,
  loadGeneratorSettings, saveGeneratorSettings, resetSettings, restoreSettings } from './storage.js';
import { THEMES } from '../core/themes.js';
import { rebaseLayout } from '../core/gridModel.js';
import { setupHolidayPicker } from './holidayPicker.js';

const TEMPLATE_URL = 'templates/classic.json';
const PAGE_LABELS = { cover: 'Cover', month: 'Month calendar', dayPlan: 'Daily Plan', dayNotes: 'Daily Notes' };
const $ = id => document.getElementById(id);

let classicTemplate = null;
let customTemplate = null;          // the layout saved by the editor, if any
let previewType = 'dayPlan';
let holidays = null;                // the Public Holidays settings (see holidayPicker.js)

/** The saved custom layout rebuilt on the current Classic template (see rebaseLayout), or null. */
function loadLayout() {
  const saved = loadCustomTemplate();
  return saved ? rebaseLayout(saved, classicTemplate) : null;
}

/** The template chosen in the Layout menu. */
const currentTemplate = () => ($('layoutChoice').value === 'custom' && customTemplate) || classicTemplate;

/** Offer "My layout" only once the editor has saved one. */
function updateLayoutChoice({ preferCustom = false } = {}) {
  const opt = $('layoutChoice').querySelector('option[value="custom"]');
  opt.disabled = !customTemplate;
  opt.textContent = customTemplate ? 'My layout' : 'My layout (make one in the layout editor)';
  if (!customTemplate) $('layoutChoice').value = 'classic';
  else if (preferCustom) $('layoutChoice').value = 'custom';
}

// ---------- form setup ----------

function addOption(sel, value, text, selected) {
  const opt = document.createElement('option');
  opt.value = value;
  opt.textContent = text;
  if (selected) opt.selected = true;
  sel.appendChild(opt);
  return opt;
}

function fillForm(d) {
  $('docName').value = d.name;
  for (let y = 2026; y <= 2035; y++) addOption($('calYear'), y, y + ' Calendar', y === d.year);
  $('weekStart').value = String(d.weekStart);
  $('handedness').value = d.leftHanded ? 'left' : 'right';
  for (let m = 360; m <= 1200; m += 30) {            // 06:00–20:00 in 30-minute steps
    addOption($('schedStart'), m, fmtMins(m), m === d.schedStart);
    addOption($('schedEnd'), m, fmtMins(m), m === d.schedEnd);
  }
  $('interval').value = String(d.interval);
  $('notesPages').value = String(d.notesPages);
  $('coverPage').checked = d.cover;

  // Fonts, grouped, each option shown in its own typeface where the browser allows it.
  const groups = {};
  for (const [key, f] of Object.entries(FONTS)) {
    let parent = $('fontChoice');
    if (f.group !== 'default') {
      if (!groups[f.group]) {
        groups[f.group] = document.createElement('optgroup');
        groups[f.group].label = f.group === 'sans' ? 'Sans-serif' : 'Serif';
        parent.appendChild(groups[f.group]);
      }
      parent = groups[f.group];
    }
    const opt = addOption(parent, key, f.label, key === d.font);
    opt.style.fontFamily = f.stack;
    opt.style.fontWeight = '700';
  }

  for (const [key, s] of Object.entries(PAGE_SHAPES)) addOption($('pageShape'), key, s.option, key === d.pageShape);
  for (const [key, label] of Object.entries(TAB_POSITIONS)) addOption($('tabPosition'), key, label, key === d.tabPosition);
  $('weekNumber').checked = d.weekNumber;

  const savedTheme = loadThemeChoice();
  const theme = THEMES[savedTheme] ? savedTheme : d.theme;
  for (const [key, th] of Object.entries(THEMES)) addOption($('themeChoice'), key, `${th.label} — ${th.desc.toLowerCase()}`, key === theme);
}

/** Show the chosen theme's main colours under its menu. */
function showThemeSwatches(themeKey) {
  const c = THEMES[themeKey].colors;
  $('themeSwatches').replaceChildren(...['ink', 'muted', 'rule', 'highlight', 'accent'].map(role => {
    const i = document.createElement('i');
    i.style.background = c[role];
    return i;
  }));
}

function readOptions() {
  return normalizeOptions({
    name: $('docName').value,
    year: parseInt($('calYear').value, 10),
    weekStart: parseInt($('weekStart').value, 10),
    leftHanded: $('handedness').value === 'left',
    font: $('fontChoice').value,
    theme: $('themeChoice').value,
    pageShape: $('pageShape').value,
    schedStart: parseInt($('schedStart').value, 10),
    schedEnd: parseInt($('schedEnd').value, 10),
    interval: parseInt($('interval').value, 10),
    notesPages: parseInt($('notesPages').value, 10),
    cover: $('coverPage').checked,
    tabPosition: $('tabPosition').value,
    weekNumber: $('weekNumber').checked
  });
}

/** Remember the whole form in this browser, so it survives a trip to the layout editor. */
function saveSettings(o = readOptions()) {
  saveViewChoices(o);
  saveGeneratorSettings({
    ...o, layout: $('layoutChoice').value, previewType,
    fileName: fileNameEdited ? $('fileName').value : ''
  });
}

// ---------- reset ----------

// Undo for "Reset settings to defaults" lasts until the page is reloaded or something is changed.
const UNDO_KEY = 'plannerTemplate.resetUndo';

function setupReset() {
  const status = $('resetStatus');
  $('resetSettings').addEventListener('click', () => {
    const before = resetSettings();
    try { sessionStorage.setItem(UNDO_KEY, JSON.stringify(before)); } catch (e) { /* no undo, still reset */ }
    location.reload();
  });

  let before = null;
  try {
    before = JSON.parse(sessionStorage.getItem(UNDO_KEY) || 'null');
    sessionStorage.removeItem(UNDO_KEY);
  } catch (e) { /* nothing to undo */ }
  if (!before) return;
  const undo = document.createElement('button');
  undo.type = 'button';
  undo.className = 'link-btn';
  undo.textContent = 'Undo';
  undo.addEventListener('click', () => { restoreSettings(before); location.reload(); });
  status.replaceChildren(loadCustomTemplate() ? 'Settings reset. Your saved layout is kept.' : 'Settings reset.', ' ', undo);
  // Once something is changed, undoing would throw that away too, so the offer goes.
  $('resetSettings').closest('.settings').addEventListener('change', () => status.replaceChildren(), { once: true });
}

// ---------- live updates ----------

let previewToken = 0;
async function refresh() {
  const o = readOptions();
  const template = currentTemplate();
  const shape = PAGE_SHAPES[o.pageShape];
  saveSettings(o);
  if (!fileNameEdited) $('fileName').value = defaultFileName(o);
  holidays.setYear(o.year);                          // look up the new year's holidays if it changed
  showThemeSwatches(o.theme);
  $('pageShapeHint').textContent = `${shape.desc} Pages are ${template.page.width} × ${Math.round(shape.height)} pt ` +
    `(${ptToIn(template.page.width)} × ${ptToIn(shape.height)} in).`;
  $('pageEstimate').textContent = `${planPages(o).pages.length.toLocaleString()} pages · ${daysInYear(o.year).length} days`;

  // The cover button only makes sense when the planner has a cover.
  const coverBtn = document.querySelector('#pagePicker [data-page="cover"]');
  coverBtn.disabled = !o.cover;
  if (!o.cover && previewType === 'cover') previewType = 'month';
  for (const b of document.querySelectorAll('#pagePicker button')) b.setAttribute('aria-pressed', String(b.dataset.page === previewType));

  const token = ++previewToken;
  try { await ensureWebFont(o.font); } catch (e) { /* draw with the fallback font */ }
  if (token !== previewToken) return;                // a newer change has already redrawn
  const page = renderPreview($('previewCanvas'), { template, options: o, pageType: previewType, holidays: holidays.byDate() });
  $('pvCaption').textContent = [PAGE_LABELS[page.type], THEMES[o.theme].label, shape.short, o.leftHanded ? 'Left handed' : 'Right handed',
    (o.weekStart === 1 ? 'Monday' : 'Sunday') + ' start', o.year].join(' · ');
}

// ---------- PDF ----------

// ---------- saving ----------

/** Whether this browser can show a Save dialog for choosing the folder (Chrome, Edge and other Chromium browsers). */
const canChooseFolder = () => typeof window.showSaveFilePicker === 'function';

/** The suggested file name, from the planner's name and year (without ".pdf"). */
const defaultFileName = o => `${o.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'planner'}-${o.year}-daily-planner`;

let fileNameEdited = false;          // once you type your own file name, it stops following the planner name

/** The name to save as: what's in the File name box (or the suggestion), safe on any system, ending in .pdf. */
function chosenFileName(o) {
  const typed = $('fileName').value.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().replace(/\.pdf$/i, '').trim();
  return (typed || defaultFileName(o)) + '.pdf';
}

/**
 * Ask where to save, where the browser allows it. Returns a file handle, null to download
 * instead, or 'cancelled'. Must run straight from the click: browsers only open the dialog
 * in response to one, so this happens before the (slow) build.
 */
async function chooseSaveLocation(fileName) {
  if (!canChooseFolder()) return null;
  try {
    return await window.showSaveFilePicker({
      suggestedName: fileName,
      types: [{ description: 'PDF document', accept: { 'application/pdf': ['.pdf'] } }]
    });
  } catch (err) {
    if (err.name === 'AbortError') return 'cancelled';
    console.warn('Save dialog unavailable; downloading instead.', err);
    return null;
  }
}

async function generate() {
  const btn = $('generateBtn'), wrap = $('progressWrap'), fill = $('progressFill'), label = $('progressLabel');
  const o = readOptions();
  const fileName = chosenFileName(o);
  btn.disabled = true;
  const handle = await chooseSaveLocation(fileName);
  if (handle === 'cancelled') { btn.disabled = false; return; }
  wrap.style.display = 'block';
  label.classList.remove('error');
  fill.style.width = '0%';
  label.textContent = 'Building pages…';
  try {
    const hol = await holidays.ready(o.year);         // finish any holiday lookup still under way
    const doc = await buildPlanner({
      jsPDF: window.jspdf.jsPDF, template: currentTemplate(), options: o, fontData: await fontBase64(o.font), holidays: hol.byDate,
      onProgress: p => { fill.style.width = Math.round(p * 96) + '%'; label.textContent = `Building pages… ${Math.round(p * 100)}%`; }
    });
    label.textContent = 'Saving PDF…';
    fill.style.width = '100%';
    await new Promise(r => setTimeout(r, 30));
    const pages = doc.internal.getNumberOfPages().toLocaleString();
    if (handle) {
      const out = await handle.createWritable();
      await out.write(doc.output('blob'));
      await out.close();
      label.textContent = `Done — ${pages} pages saved as “${handle.name}”.`;
    } else {
      doc.save(fileName);
      label.textContent = `Done — ${pages} pages downloaded as “${fileName}”.`;
    }
    if (hol.error) label.textContent += ` Public holidays couldn’t be looked up (${hol.error}), so they aren’t marked.`;
  } catch (err) {
    label.classList.add('error');
    label.textContent = 'Something went wrong: ' + err.message;
    console.error(err);
  } finally {
    btn.disabled = false;
  }
}

// ---------- start ----------

async function start() {
  try {
    const res = await fetch(TEMPLATE_URL, { cache: 'no-cache' });   // always check for an updated template
    if (!res.ok) throw new Error(`couldn't load ${TEMPLATE_URL} (${res.status})`);
    classicTemplate = await res.json();
  } catch (err) {
    $('progressWrap').style.display = 'block';
    $('progressLabel').classList.add('error');
    $('progressLabel').textContent = 'The page layout template failed to load: ' + err.message;
    $('generateBtn').disabled = true;
    return;
  }
  // Everything as last left: the form as saved here, with page shape, hand, tabs and week
  // number as last chosen here or in the layout editor.
  setupReset();
  const saved = loadGeneratorSettings();
  fillForm(normalizeOptions({ ...DEFAULT_OPTIONS, ...saved, ...loadViewChoices() }));
  if (PAGE_LABELS[saved.previewType]) previewType = saved.previewType;
  if (typeof saved.fileName === 'string' && saved.fileName.trim()) { $('fileName').value = saved.fileName; fileNameEdited = true; }
  holidays = setupHolidayPicker({
    country: $('holidayCountry'), region: $('holidayRegion'), regionField: $('holidayRegionField'), status: $('holidayStatus')
  }, () => refresh());
  customTemplate = loadLayout();
  updateLayoutChoice({ preferCustom: saved.layout !== 'classic' });
  // Pick up layout changes saved by the editor in another tab.
  window.addEventListener('storage', e => {
    if (e.key !== CUSTOM_TEMPLATE_KEY) return;
    const hadCustom = !!customTemplate;
    customTemplate = loadLayout();
    updateLayoutChoice({ preferCustom: !hadCustom });
    refresh();
  });
  $('saveHint').textContent = canChooseFolder()
    ? 'When you click Generate PDF, you choose the folder to save it in, and can change the name there too.'
    : 'Your browser saves it to its downloads folder. To choose a folder each time, turn on “Ask where to save each file” in your browser’s settings.';
  $('fileName').addEventListener('input', () => { fileNameEdited = $('fileName').value.trim() !== ''; saveSettings(); });
  $('fileName').addEventListener('change', () => { if (!fileNameEdited) refresh(); });   // emptied: back to the suggestion
  for (const el of document.querySelectorAll('.settings input:not(#fileName), .settings select')) {
    el.addEventListener('input', refresh);
    el.addEventListener('change', refresh);
  }
  $('pagePicker').addEventListener('click', e => {
    const b = e.target.closest('button[data-page]');
    if (!b || b.disabled) return;
    previewType = b.dataset.page;
    refresh();
  });
  $('themeChoice').addEventListener('change', () => saveThemeChoice($('themeChoice').value));
  $('generateBtn').addEventListener('click', generate);
  // Coming back with the browser's Back button can show this page as it was left, without
  // reloading it: pick up anything changed in the layout editor meanwhile.
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    const view = normalizeOptions(loadViewChoices());
    $('pageShape').value = view.pageShape;
    $('handedness').value = view.leftHanded ? 'left' : 'right';
    $('tabPosition').value = view.tabPosition;
    $('weekNumber').checked = view.weekNumber;
    if (THEMES[loadThemeChoice()]) $('themeChoice').value = loadThemeChoice();
    const hadCustom = !!customTemplate;
    customTemplate = loadLayout();
    updateLayoutChoice({ preferCustom: !hadCustom });
    refresh();
  });
  refresh();
}

start();
