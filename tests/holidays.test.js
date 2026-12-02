// Public holidays: filtering Nager.Date's data, regions (including split Canterbury), lookups,
// and passing holidays through to the renderer. Uses saved copies of real responses, so the
// tests don't need the internet.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeHolidays, regionChoices, holidaysByDate, holidayKey, regionName, countryName, fetchHolidays, fetchCountries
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
