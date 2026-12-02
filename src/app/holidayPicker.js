// The generator's Public Holidays settings: choose a country (and region), look its holidays up
// for the planner's year, and keep the choice in this browser.

import { fetchCountries, fetchHolidays, regionChoices, holidaysByDate, countryName, ALL_REGIONS } from '../core/holidays.js';

const KEY = 'plannerTemplate.holidays';
const loadChoice = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const saveChoice = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* not essential */ } };

function addOption(sel, value, text) {
  const o = document.createElement('option');
  o.value = value; o.textContent = text;
  sel.appendChild(o);
  return o;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const countNames = byDate => Object.values(byDate).reduce((n, names) => n + names.length, 0);

/**
 * @param {object} els  { country, region, regionField, status } elements
 * @param {Function} onChange  called when the holidays to show have changed (redraw the preview)
 * @returns {{ setYear(year:number):void, byDate():object, ready(year:number):Promise<{byDate:object, error:string|null}> }}
 */
export function setupHolidayPicker({ country, region, regionField, status }, onChange) {
  const choice = { country: '', region: '', ...loadChoice() };
  let year = null;
  let list = [];              // the chosen country's holidays for `year`
  let error = null;           // why they couldn't be loaded, if they couldn't
  let pending = Promise.resolve();
  let token = 0;

  function showStatus() {
    if (!choice.country) { status.textContent = ''; return; }
    if (error) { status.textContent = `Couldn’t look up holidays: ${error}. The planner will be made without them.`; return; }
    const national = countNames(holidaysByDate(list, ''));
    const regional = countNames(holidaysByDate(list, choice.region)) - national;
    if (choice.region === ALL_REGIONS) {
      status.textContent = `${countryName(choice.country)}, ${year}: ${plural(national, 'nationwide holiday')}, ` +
        `plus ${regional} regional, each marked with where it applies.`;
      return;
    }
    const where = choice.region ? region.selectedOptions[0]?.textContent : '';
    status.textContent = `${countryName(choice.country)}, ${year}: ${plural(national, 'nationwide holiday')}` +
      (where ? `, plus ${regional} for ${where}.` : '.') +
      (!where && regionChoices(list).length ? ' Choose a region to add its own holidays too.' : '');
  }

  function fillRegions() {
    const choices = regionChoices(list);
    region.replaceChildren();
    addOption(region, '', 'Nationwide holidays only');
    addOption(region, ALL_REGIONS, 'Nationwide + all regions');
    const one = document.createElement('optgroup');
    one.label = 'Nationwide + one region';
    region.appendChild(one);
    for (const r of choices) addOption(one, r.value, r.label);
    if (choice.region !== ALL_REGIONS && !choices.some(r => r.value === choice.region)) choice.region = '';
    region.value = choice.region;
    regionField.hidden = !choices.length;
  }

  function load() {
    const my = ++token;
    error = null;
    if (!choice.country) {
      const had = list.length > 0;
      list = [];
      regionField.hidden = true;
      showStatus();
      if (had) onChange();
      return (pending = Promise.resolve());
    }
    status.textContent = 'Looking up holidays…';
    return (pending = fetchHolidays(choice.country, year)
      .then(l => { if (my === token) list = l; })
      .catch(err => { if (my === token) { list = []; error = err.message; } })
      .then(() => {
        if (my !== token) return;
        fillRegions();
        showStatus();
        onChange();
      }));
  }

  // Countries come from the service too; offline, a saved country is still offered.
  fetchCountries()
    .then(countries => {
      for (const c of countries) addOption(country, c.code, c.name);
      country.value = countries.some(c => c.code === choice.country) ? choice.country : '';
      if (country.value !== choice.country) { choice.country = ''; load(); }
    })
    .catch(err => {
      if (choice.country) { addOption(country, choice.country, countryName(choice.country)); country.value = choice.country; }
      if (!choice.country) status.textContent = `The list of countries couldn’t be loaded (${err.message}). Holidays need an internet connection.`;
    });

  country.addEventListener('change', () => {
    choice.country = country.value;
    choice.region = '';
    saveChoice(choice);
    load();
  });
  region.addEventListener('change', () => {
    choice.region = region.value;
    saveChoice(choice);
    showStatus();
    onChange();
  });

  return {
    /** Look holidays up for the planner's year (does nothing if they're already loaded). */
    setYear(y) { if (y !== year) { year = y; load(); } },
    /** The holidays to show now, by date ({} while loading, or with no country). */
    byDate: () => holidaysByDate(list, choice.region),
    /** Wait for the lookup for `y` to finish; used before building the PDF. */
    async ready(y) {
      this.setYear(y);
      await pending;
      return { byDate: holidaysByDate(list, choice.region), error: choice.country ? error : null };
    }
  };
}
