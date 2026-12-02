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

// Other names a region's holidays go by, so a name like "Westland Anniversary Day" is known to
// say where it applies.
const REGION_ALIASES = { 'NZ-WTC': ['Westland'] };

/** The region choice that shows every holiday in the country, each regional one tagged with where it applies. */
export const ALL_REGIONS = '*';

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

const shortCode = code => code.split('-').slice(1).join('-') || code;

// What a country calls its regions, for counts like "10 states".
const REGION_NOUNS = { AU: 'states', US: 'states', DE: 'states', CA: 'provinces', GB: 'nations' };

// For comparing names: lower case, curly apostrophes made straight.
const plain = s => s.toLowerCase().replace(/[‘’]/g, "'");

/**
 * Where a regional holiday applies, for "Nationwide + all regions": "" when its name already
 * says (Wellington Anniversary Day), else short region codes ("WA", "NSW, ACT, WA"). When a day
 * applies to most regions, the ones that miss out are listed instead ("not TAS"); when the list
 * would still be long, just how many ("10 states").
 */
export function regionTag(name, regions, allCodes) {
  const says = regions.some(code => [regionName(code), ...(REGION_ALIASES[code] || [])]
    .some(n => plain(name).includes(plain(n))));
  const missing = allCodes.filter(c => !regions.includes(c));
  if (says || !missing.length) return '';
  if (missing.length < regions.length && missing.length <= 3) return 'not ' + missing.map(shortCode).join(', ');
  if (regions.length <= 4) return regions.map(shortCode).sort().join(', ');
  return `${regions.length} ${REGION_NOUNS[regions[0].split('-')[0]] || 'regions'}`;
}

/** Every holiday, with regional ones named with where they apply: "Labour Day (WA)". */
function allRegionsByDate(holidays) {
  const allCodes = [...new Set(holidays.flatMap(h => h.regions || []))].sort();
  // The same day under one name can be listed more than once for different regions (Australia's
  // Anzac Day): put them together first.
  const merged = new Map();
  for (const h of holidays) {
    const key = h.date + '|' + h.name;
    const m = merged.get(key);
    if (!m) merged.set(key, { ...h, regions: h.regions && h.regions.slice() });
    else if (m.regions) m.regions = h.regions ? [...new Set([...m.regions, ...h.regions])] : null;
  }
  const out = {};
  for (const h of merged.values()) {
    const tag = h.regions ? regionTag(h.name, h.regions, allCodes) : '';
    const label = tag ? `${h.name} (${tag})` : h.name;
    // Nationwide days come first on a date.
    const list = (out[h.date] = out[h.date] || []);
    h.regions ? list.push(label) : list.unshift(label);
  }
  return out;
}

/**
 * The holidays that apply to one region (or, with no region, only the nationwide ones; with
 * ALL_REGIONS, all of them), keyed by date: { 'YYYY-MM-DD': ['Waitangi Day'] }.
 */
export function holidaysByDate(holidays, region = '') {
  if (region === ALL_REGIONS) return allRegionsByDate(holidays);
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
