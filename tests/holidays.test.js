// Public holidays: filtering Nager.Date's data, regions (including split Canterbury), lookups,
// and passing holidays through to the renderer. Uses saved copies of real responses, so the
// tests don't need the internet.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeHolidays, regionChoices, holidaysByDate, holidayKey, regionName, countryName, fetchHolidays, fetchCountries,
  ALL_REGIONS, regionTag
} from '../src/core/holidays.js';

const fixture = name => JSON.parse(readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8'));
const nz = normalizeHolidays(fixture('holidays-nz-2026.json'));
const us = normalizeHolidays(fixture('holidays-us-2026.json'));

test('only days off are kept', () => {
  assert.equal(nz.length, 23, 'every New Zealand entry is a public holiday');
  const names = us.map(h => h.name);
  assert.ok(names.includes('Columbus Day'), 'bank holidays are kept');
  assert.ok(!names.includes("Lincoln's Birthday"), 'observances are skipped');
  assert.ok(!names.includes('Truman Day'), 'school/government-only days are skipped');
  const goodFriday = us.filter(h => h.name === 'Good Friday');
  assert.equal(goodFriday.length, 1, 'Texas’s optional Good Friday is skipped…');
  assert.ok(goodFriday[0].regions.includes('US-NC'), '…but states where it’s a public holiday keep it');
  assert.deepEqual(normalizeHolidays(null), []);
  assert.deepEqual(normalizeHolidays([{ date: 'soon', name: 'x' }]), [], 'bad dates are dropped');
});

test('New Zealand: nationwide days, Mondayised dates and regional anniversaries', () => {
  const national = holidaysByDate(nz, '');
  assert.equal(Object.keys(national).length, 11);
  assert.deepEqual(national['2026-04-27'], ['Anzac Day'], 'Anzac Day (a Saturday) is observed on Monday');
  assert.deepEqual(national['2026-12-28'], ['Boxing Day']);
  assert.deepEqual(national['2026-07-10'], ['Matariki']);
  assert.equal(national['2026-01-19'], undefined, 'regional days are left out without a region');

  const wellington = holidaysByDate(nz, 'NZ-WGN');
  assert.deepEqual(wellington['2026-01-19'], ['Wellington Anniversary Day']);
  assert.equal(Object.keys(wellington).length, 12);
  assert.deepEqual(holidaysByDate(nz, 'NZ-AUK')['2026-01-26'], ['Auckland Anniversary Day'], 'English names are shown');
});

test('Canterbury is split: each part gets only its own anniversary day', () => {
  const labels = regionChoices(nz).map(r => r.label);
  assert.ok(labels.includes('Canterbury (North & Central)') && labels.includes('South Canterbury'));
  assert.ok(labels.includes('Wellington') && labels.includes('Hawke’s Bay'));
  assert.deepEqual(labels, [...labels].sort((a, b) => a.localeCompare(b)), 'sorted by name');

  const north = holidaysByDate(nz, 'NZ-CAN'), south = holidaysByDate(nz, 'NZ-CAN:south');
  assert.ok(north['2026-11-13'] && !north['2026-09-28'], 'North & Central: show day, not Dominion Day');
  assert.ok(south['2026-09-28'] && !south['2026-11-13'], 'South Canterbury: Dominion Day only');
});

test('nationwide + all regions: every holiday, each regional one marked with where it applies', () => {
  const au = normalizeHolidays(fixture('holidays-au-2026.json'));
  const all = holidaysByDate(au, ALL_REGIONS);
  assert.deepEqual(all['2026-03-02'], ['Labour Day (WA)'], 'one state: its code');
  assert.deepEqual(all['2026-03-09'], ['Canberra Day (ACT)', 'Adelaide Cup Day (SA)', 'Eight Hours Day (TAS)', 'Labour Day (VIC)'],
    'several regional days on one date are all kept');
  assert.deepEqual(all['2026-04-05'], ['Easter Sunday (not TAS)'], 'most states: the ones that miss out');
  assert.deepEqual(all['2026-04-25'], ['Anzac Day (not ACT, NSW, WA)'], 'entries split by region are put back together');
  assert.deepEqual(all['2026-04-27'], ['Anzac Day (ACT, NSW, WA)'], 'and the observed Monday is separate');
  assert.deepEqual(all['2026-06-01'], ['Reconciliation Day (ACT)', 'Western Australia Day'], 'a name that says where needs no tag');
  assert.deepEqual(all['2026-01-26'], ['Australia Day'], 'nationwide days are untagged');

  const nzAll = holidaysByDate(nz, ALL_REGIONS);
  assert.equal(Object.keys(nzAll).length, 22, 'every date with a holiday, nationwide or regional');
  for (const names of Object.values(nzAll)) assert.ok(names.every(n => !/\)$/.test(n) || n.includes('(South)')), 'NZ anniversary days already say where: ' + names);
  assert.deepEqual(nzAll['2026-11-30'], ['Chatham Islands Anniversary Day', 'Westland Anniversary Day'], 'Westland is the West Coast');
  assert.ok(nzAll['2026-09-28'] && nzAll['2026-11-13'], 'both Canterbury days');

  const usAll = holidaysByDate(us, ALL_REGIONS);
  assert.deepEqual(usAll['2026-04-03'], ['Good Friday (10 states)'], 'long lists become a count');
  assert.equal(usAll['2026-10-12'][0], 'Columbus Day', 'nationwide names come first on a date');

  // A single region is unchanged: no tags.
  assert.deepEqual(holidaysByDate(au, 'AU-WA')['2026-03-02'], ['Labour Day']);
  assert.equal(regionTag('Labour Day', ['AU-WA', 'AU-VIC'], ['AU-VIC', 'AU-WA']), '', 'a day everywhere needs no tag');
});

test('names, keys and dates', () => {
  assert.equal(regionName('NZ-MWT'), 'Manawatū-Whanganui');
  assert.equal(regionName('US-TX'), 'Texas');
  assert.equal(regionName('FR-75'), '75', 'unlisted countries show the code');
  assert.equal(countryName('NZ'), 'New Zealand');
  assert.equal(holidayKey(new Date(2026, 1, 6)), '2026-02-06');
  // Two holidays on one day are both kept.
  const both = holidaysByDate(nz, 'NZ-CIT');
  assert.deepEqual(both['2026-11-30'], ['Chatham Islands Anniversary Day']);
});

test('looking holidays up: errors are explained, and results are reused', async () => {
  let calls = 0;
  const ok = async url => { calls++; return { ok: true, status: 200, json: async () => (url.includes('Available') ? [{ countryCode: 'NZ', name: 'NZ' }] : fixture('holidays-nz-2026.json')) }; };
  assert.equal((await fetchHolidays('NZ', 2030, ok)).length, 23);
  await fetchHolidays('NZ', 2030, ok);
  assert.equal(calls, 1, 'the same country and year is only fetched once');
  assert.deepEqual(await fetchCountries(ok), [{ code: 'NZ', name: 'New Zealand' }]);

  const missing = async () => ({ ok: false, status: 404, json: async () => ({}) });
  await assert.rejects(fetchHolidays('XX', 2026, missing), /no holidays are listed/);
  const down = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(fetchHolidays('AU', 2031, down), /Failed to fetch/);
  // A failed lookup isn't remembered, so it can be tried again.
  assert.equal((await fetchHolidays('AU', 2031, ok)).length, 23);
});

// ---------- drawing ----------

import { jsPDF } from 'jspdf';
import { makeRecordingJsPDF } from './helpers/recorder.js';
import { buildPlanner } from '../src/render/buildPlanner.js';
import { FONTS, normalizeOptions } from '../src/core/settings.js';
import { pdfSafe } from '../src/render/draw.js';

const root = new URL('../', import.meta.url);
const classic = JSON.parse(readFileSync(new URL('templates/classic.json', root), 'utf8'));
const fontData = key => readFileSync(new URL(`assets/fonts/pdf/${FONTS[key].file}`, root)).toString('base64');

async function record(holidays, overrides = {}) {
  const options = normalizeOptions({ notesPages: 1, cover: false, ...overrides });
  const rec = makeRecordingJsPDF(jsPDF);
  await buildPlanner({ jsPDF: rec.RecordingJsPDF, template: classic, options, fontData: fontData(options.font), holidays });
  return { doc: rec.docs[0], real: rec.docs[0].real };
}
const num = s => s.match(/-?[\d.]+/g).map(Number);
// Pages (no cover, 1 notes page): each month's calendar, then plan + notes for each day.
const planPageOf = (month, day) => { let p = 0; for (let m = 0; m < month; m++) p += 1 + 2 * new Date(2026, m + 1, 0).getDate(); return p + 1 + 2 * (day - 1); };

test('drawing: day label (A), week-strip dot (C) and calendar names (D)', async () => {
  const wellington = holidaysByDate(nz, 'NZ-WGN');
  const { doc } = await record(wellington);
  const waitangi = doc.pages[planPageOf(1, 6)];
  const label = waitangi.find(s => s.startsWith('text "WAITANGI DAY"'));
  assert.ok(label, 'the label names the holiday');
  const [lx, ly] = num(label.split('@')[1]);
  const pill = waitangi.find(s => s.startsWith('roundedRect') && s.includes('fill=#c7d9ee') && Math.abs(num(s.split(' ')[1])[0] - 36) < 1e-6);
  const [px, py, pw, ph] = num(pill.split(' ')[1]);
  assert.ok(py > 60 && py + ph < 80, 'the label sits between the title and the week strip');
  assert.ok(lx > px && ly < py + ph, 'text inside its tint');
  assert.equal(doc.pages[planPageOf(1, 5)].some(s => s.startsWith('text "WAITANGI')), false, 'no label on other days');
  assert.ok(!doc.pages[planPageOf(1, 5)].some(s => /^roundedRect [\d.]+,65\.5/.test(s)), 'no empty tint either');

  // C: the week strip on Thursday 5 February marks Friday 6 February (and only that day).
  const dots = doc.pages[planPageOf(1, 5)].filter(s => s.startsWith('circle '));
  assert.equal(dots.length, 1);
  assert.deepEqual(num(dots[0].split(' ')[1]).slice(0, 2), [36 + 4 * 38 + 17, 107], 'under Friday’s day name');
  assert.equal(doc.pages[planPageOf(1, 12)].filter(s => s.startsWith('circle ')).length, 0, 'none in a week without holidays');

  // D: February's calendar names Waitangi Day in its tinted box; Nelson's anniversary is another region's.
  const feb = doc.pages[planPageOf(1, 1) - 1];
  assert.ok(feb.some(s => s.startsWith('text "WAITANGI DAY"') && /size=5\.5 /.test(s)), 'name in the box');
  const tinted = feb.filter(s => s.startsWith('roundedRect') && s.includes('style=F fill=#c7d9ee') && num(s.split(' ')[1])[1] >= 104);
  assert.equal(tinted.length, 1, 'one tinted date (besides February’s month tab)');
  assert.ok(!feb.some(s => s.startsWith('text "NELSON')), 'another region’s day is left out');
  const jan = doc.pages[0];
  assert.ok(jan.some(s => s.startsWith('text "WELLINGTON"')), 'this region’s day is shown');
});

test('drawing: long names fit their box, left-handed labels mirror, and nothing changes without holidays', async () => {
  const long = { '2026-03-03': ['Canterbury (North & Central) Anniversary Day', 'Another Very Long Holiday Name Here'] };
  for (const font of Object.keys(FONTS)) {
    const { doc, real } = await record(long, { font });
    const march = doc.pages[planPageOf(2, 1) - 1];
    const cellW = (468 - 24) / 7;
    const lines = march.filter(s => /size=5\.5 /.test(s) && s.startsWith('text '));
    assert.ok(lines.length >= 2 && lines.length <= 4, `${font}: 2–4 lines (${lines.length})`);
    real.setFont(FONTS[font].name, 'bold'); real.setFontSize(5.5);
    for (const l of lines) {
      const str = JSON.parse(l.slice(5, l.indexOf(' @')));
      assert.ok(real.getTextWidth(str) + 0.5 * (str.length - 1) <= cellW - 12 + 1e-6, `${font}: “${str}” fits`);
    }
    assert.ok(lines.at(-1).includes('…'), 'cut short with an ellipsis');
  }

  const { doc } = await record({ '2026-02-06': ['Waitangi Day'] }, { leftHanded: true });
  const pill = doc.pages[planPageOf(1, 6)].find(s => s.startsWith('roundedRect') && s.includes('fill=#c7d9ee') && /,65\.5,/.test(s));
  const [x, , w] = num(pill.split(' ')[1]);
  assert.ok(Math.abs(x + w - 504) < 1e-6, 'left-handed: lined up with the right-aligned title');

  const plain = await record({});
  const none = await record(undefined);
  assert.deepEqual(plain.doc.pages, none.doc.pages, 'no holidays draws the same as before');
});

test('names are made safe for the embedded fonts', () => {
  assert.equal(pdfSafe('Matariki'), 'Matariki');
  assert.equal(pdfSafe('Manawatū Day'), 'Manawatu Day', 'letters outside the fonts lose their accents');
  assert.equal(pdfSafe('Fête · King’s Birthday…'), 'Fête · King’s Birthday…', 'Latin-1 and common punctuation are kept');
});
