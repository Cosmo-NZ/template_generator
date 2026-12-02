// Wires the settings form to the live preview and the PDF builder.

import { PAGE_SHAPES, FONTS, TAB_POSITIONS, DEFAULT_OPTIONS, normalizeOptions, ptToIn } from '../core/settings.js';
import { fmtMins, daysInYear } from '../core/calendar.js';
import { planPages } from '../core/pagePlan.js';
import { buildPlanner } from '../render/buildPlanner.js';
import { renderPreview } from './preview.js';
import { fontBase64, ensureWebFont } from './fonts.js';
import { loadCustomTemplate, CUSTOM_TEMPLATE_KEY, loadThemeChoice, saveThemeChoice } from './storage.js';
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

// ---------- live updates ----------

let previewToken = 0;
async function refresh() {
  const o = readOptions();
  const template = currentTemplate();
  const shape = PAGE_SHAPES[o.pageShape];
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

async function generate() {
  const btn = $('generateBtn'), wrap = $('progressWrap'), fill = $('progressFill'), label = $('progressLabel');
  const o = readOptions();
  btn.disabled = true;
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
    const safe = o.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'planner';
    doc.save(`${safe}-${o.year}-daily-planner.pdf`);
    label.textContent = `Done — ${doc.internal.getNumberOfPages().toLocaleString()} pages generated.` +
      (hol.error ? ` Public holidays couldn’t be looked up (${hol.error}), so they aren’t marked.` : '');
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
  fillForm(DEFAULT_OPTIONS);
  holidays = setupHolidayPicker({
    country: $('holidayCountry'), region: $('holidayRegion'), regionField: $('holidayRegionField'), status: $('holidayStatus')
  }, () => refresh());
  customTemplate = loadLayout();
  updateLayoutChoice({ preferCustom: true });
  // Pick up layout changes saved by the editor in another tab.
  window.addEventListener('storage', e => {
    if (e.key !== CUSTOM_TEMPLATE_KEY) return;
    const hadCustom = !!customTemplate;
    customTemplate = loadLayout();
    updateLayoutChoice({ preferCustom: !hadCustom });
    refresh();
  });
  for (const el of document.querySelectorAll('.settings input, .settings select')) {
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
  refresh();
}

start();
