// Public holidays from Nager.Date (https://date.nager.at), a free, open-source holiday service
// that browsers are allowed to read from any page. Holidays are fetched while the planner is set
// up and written into the PDF; the PDF itself never looks anything up.
//
// Nager.Date already moves holidays that fall on a weekend to the day they're observed (for example
// New Zealand's Mondayisation), so dates are used as given.

export const HOLIDAY_API = 'https://date.nager.at/api/v3';

// Kinds of day kept: days off for most people. Skipped: observances (no day off), optional days,
// and days only for schools or government offices.
const KEPT_TYPES = new Set(['Public', 'Bank']);

// Names for region codes (Nager.Date gives only ISO 3166-2 codes). Countries not listed here show
// the code without its country prefix.
const REGION_NAMES = {
  NZ: {
    AUK: 'Auckland', BOP: 'Bay of Plenty', CAN: 'Canterbury', CIT: 'Chatham Islands', GIS: 'Gisborne',
    HKB: 'Hawke’s Bay', MBH: 'Marlborough', MWT: 'Manawatū-Whanganui', NSN: 'Nelson', NTL: 'Northland',
    OTA: 'Otago', STL: 'Southland', TAS: 'Tasman', TKI: 'Taranaki', WGN: 'Wellington', WKO: 'Waikato',
    WTC: 'West Coast'
  },
  AU: {
    ACT: 'Australian Capital Territory', NSW: 'New South Wales', NT: 'Northern Territory', QLD: 'Queensland',
    SA: 'South Australia', TAS: 'Tasmania', VIC: 'Victoria', WA: 'Western Australia'
  },
  GB: { ENG: 'England', NIR: 'Northern Ireland', SCT: 'Scotland', WLS: 'Wales' },
  CA: {
    AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick', NL: 'Newfoundland and Labrador',
    NS: 'Nova Scotia', NT: 'Northwest Territories', NU: 'Nunavut', ON: 'Ontario', PE: 'Prince Edward Island',
    QC: 'Quebec', SK: 'Saskatchewan', YT: 'Yukon'
  },
  US: {
    AK: 'Alaska', AL: 'Alabama', AR: 'Arkansas', AZ: 'Arizona', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
    DC: 'District of Columbia', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', IA: 'Iowa', ID: 'Idaho',
    IL: 'Illinois', IN: 'Indiana', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', MA: 'Massachusetts', MD: 'Maryland',
    ME: 'Maine', MI: 'Michigan', MN: 'Minnesota', MO: 'Missouri', MS: 'Mississippi', MT: 'Montana',
    NC: 'North Carolina', ND: 'North Dakota', NE: 'Nebraska', NH: 'New Hampshire', NJ: 'New Jersey',
    NM: 'New Mexico', NV: 'Nevada', NY: 'New York', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
    RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
    VA: 'Virginia', VT: 'Vermont', WA: 'Washington', WI: 'Wisconsin', WV: 'West Virginia', WY: 'Wyoming'
  },
  DE: {
    BB: 'Brandenburg', BE: 'Berlin', BW: 'Baden-Württemberg', BY: 'Bavaria', HB: 'Bremen', HE: 'Hesse',
    HH: 'Hamburg', MV: 'Mecklenburg-Vorpommern', NI: 'Lower Saxony', NW: 'North Rhine-Westphalia',
    RP: 'Rhineland-Palatinate', SH: 'Schleswig-Holstein', SL: 'Saarland', SN: 'Saxony', ST: 'Saxony-Anhalt',
    TH: 'Thuringia'
  }
};

// Regions that share a code but keep different holidays. Nager.Date files South Canterbury's
// anniversary ("Dominion Day") under Canterbury's code, so Canterbury is split in two. Each part
// skips the other's day, matched by its English or local name.
const SPLIT_REGIONS = {
  'NZ-CAN': [
    { value: 'NZ-CAN', label: 'Canterbury (North & Central)', skip: ['Canterbury (South) Anniversary Day', 'Dominion Day'] },
    { value: 'NZ-CAN:south', label: 'South Canterbury', skip: ['Canterbury Anniversary Day', 'Canterbury (North & Central) Anniversary Day'] }
  ]
};

/** Readable name for a region code, e.g. "NZ-WGN" → "Wellington". */
export function regionName(code) {
  const [country, sub] = code.split('-');
  return (REGION_NAMES[country] && REGION_NAMES[country][sub]) || sub || code;
}

/** Country name in English, e.g. "NZ" → "New Zealand". */
export function countryName(code, fallback = code) {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || fallback; } catch (e) { return fallback; }
}

/**
 * Keep the holidays people get a day off for, in a simple shape:
 * [{ date: 'YYYY-MM-DD', name, localName, regions: [codes] | null }]  (null = the whole country)
 * `name` is in English; `localName` is in the country's language.
 */
export function normalizeHolidays(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter(h => h && /^\d{4}-\d{2}-\d{2}$/.test(h.date) && (h.types || ['Public']).some(t => KEPT_TYPES.has(t)))
    .map(h => ({
      date: h.date,
      name: String(h.name || h.localName || 'Holiday'),
      localName: String(h.localName || h.name || 'Holiday'),
      regions: h.global === false && Array.isArray(h.counties) && h.counties.length ? h.counties.slice() : null
    }));
}

/** Region choices for a country's holidays, sorted by name: [{ value, label }]. */
export function regionChoices(holidays) {
  const codes = [...new Set(holidays.flatMap(h => h.regions || []))];
  return codes.flatMap(code => SPLIT_REGIONS[code] || [{ value: code, label: regionName(code) }])
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * The holidays that apply to one region (or, with no region, only the nationwide ones),
 * keyed by date: { 'YYYY-MM-DD': ['Waitangi Day'] }.
 */
export function holidaysByDate(holidays, region = '') {
  const [code] = region.split(':');
  const split = (SPLIT_REGIONS[code] || []).find(r => r.value === region);
  const out = {};
  for (const h of holidays) {
    const skipped = split && (split.skip.includes(h.name) || split.skip.includes(h.localName));
    const applies = !h.regions || (code && h.regions.includes(code) && !skipped);
    if (!applies) continue;
    (out[h.date] = out[h.date] || []).includes(h.name) || out[h.date].push(h.name);
  }
  return out;
}

/** Key for a local date, matching holidaysByDate. */
export const holidayKey = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- fetching ----------

const cache = new Map();

/** Countries Nager.Date has holidays for: [{ code, name }], sorted by name. */
export async function fetchCountries(fetchImpl = fetch) {
  if (!cache.has('countries')) {
    cache.set('countries', (async () => {
      const res = await fetchImpl(`${HOLIDAY_API}/AvailableCountries`);
      if (!res.ok) throw new Error(`the holiday service answered ${res.status}`);
      const list = await res.json();
      return list.map(c => ({ code: c.countryCode, name: countryName(c.countryCode, c.name) }))
        .sort((a, b) => a.name.localeCompare(b.name));
    })().catch(err => { cache.delete('countries'); throw err; }));
  }
  return cache.get('countries');
}

/** A country's holidays for one year, normalized (see normalizeHolidays). */
export async function fetchHolidays(country, year, fetchImpl = fetch) {
  const key = `${country}-${year}`;
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      const res = await fetchImpl(`${HOLIDAY_API}/PublicHolidays/${year}/${encodeURIComponent(country)}`);
      if (res.status === 404) throw new Error(`no holidays are listed for ${countryName(country)}`);
      if (!res.ok) throw new Error(`the holiday service answered ${res.status}`);
      return normalizeHolidays(await res.json());
    })().catch(err => { cache.delete(key); throw err; }));
  }
  return cache.get(key);
}
