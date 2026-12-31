/**
 * Dataset vocabulary, decoding, shared filter and summary helpers.
 *
 * Rows are the offers of “CityMETER Land for Sale Thailand — Research Master” (data/listings.json, built by
 * scripts/build-data.py). One row = one plot offered for sale on a public listing site, with the price, the size and the map
 * point its seller gave, on the day it was listed. A count of rows is a count of offers (“ประกาศ”), never of vacant plots, of
 * title deeds or of transactions. Nothing here merges, moves or mutates a row.
 *
 * What a view shows (DATA_METHOD.md §2): EVERY offer of the file, from the sites whose terms were read and hold no ban on
 * using listing data. An offer whose page is gone or says it has expired is not in the file. A `duplicate` (row.dupOf) is a
 * second offer of a plot another row already stands for: it is shown under that row and is in no total.
 *
 * Two measures (a contract, DATA_METHOD.md §4):
 *   price (default) — the asking price per square wah (ตารางวา, 4 sq m): the amount an offer asks ÷ the size it states. An area
 *                     reads the median of its offers from ONE up (LDS `price`), always with its n; below PRICE_FEW_N its
 *                     outline is dashed. An offer outside the plausible range (row.odd) is shown and is in no median. Never a
 *                     contract, a transaction or a valuation.
 *   count           — offers (“ประกาศ”, LDS `count`).
 *
 * A small plot asks more per square wah than a large one in the same place, so nothing is set against a place without its size:
 * the size bands (SIZE_BANDS) are a filter of every view, and a comparison stays inside one band (js/price-compare.js).
 *
 * Every row carries the day it was listed (row.date) and the age group that day falls in (y1 · y2 · y3): the symbol's shape.
 *
 * Area = the อำเภอ/เขต (DISTRICT) the sheet records with its code. A point is the one the seller gave (row.pinId says how):
 * the research team checked that it lies in that district, not that it stands on the plot, and every label says so. A point set
 * on a map or written as coordinates is drawn filled; one that only comes from a map search link is drawn hollow (isPlaced). An
 * open offer shows a dashed circle that covers the area it states: not the plot's shape and not its boundary (js/plots.js).
 *
 * Where the site is published the first file gives every point to about a kilometre, and the exact point comes with the part of
 * its province (js/shell/parts.js, js/app.js).
 */
import {seriesOf} from './cues.js';
import {DATASET} from './dataset.js';
import {T, num, dec, EN, plural, dateText} from './words.js';

/** Measures: `price` (default) and `count`. Thai and English of every word a view needs. */
export const METRICS = Object.freeze({
  price: Object.freeze({id: 'price', one: DATASET.perUnitTh, oneEn: DATASET.perUnitEn, label: DATASET.unitPriceTh, labelEn: DATASET.unitPriceEn, subject: DATASET.unitPriceTh, subjectEn: DATASET.unitPriceEn, median: true}),
  count: Object.freeze({id: 'count', one: 'ประกาศ', oneEn: 'listings', label: DATASET.nounTh, labelEn: DATASET.nounEnPlural, subject: DATASET.nounTh, subjectEn: DATASET.nounEnPlural}),
});
export const DEFAULT_METRIC = 'price';
export const metricOf = id => METRICS[id] || METRICS[DEFAULT_METRIC];
/** Unit words for a measure in the page's language ('' = the default measure). */
export function unitWords(metric = '') {
  const m = metricOf(metric);
  return {id: m.id, mode: m.id, one: T(m.one, m.oneEn), label: T(m.label, m.labelEn), subject: T(m.subject, m.subjectEn), median: Boolean(m.median)};
}
/** An area shows its median from one price up; below this many the outline is dashed (scripts/dataset.json priceFewN). */
export const PRICE_FEW_N = 5;
/** Areas are set against each other as lowest and highest only from this many prices each (js/area-insight.js). */
export const COMPARE_MIN_N = 3;

/** Size bands of a plot (the area its offer states, in square wah; 400 = one rai). */
export const SIZE_BANDS = Object.freeze([
  Object.freeze({id: 's1', th: 'ไม่เกิน 100 ตร.ว.', en: 'up to 100 sq wah', short: '≤100 ว.', shortEn: '≤100 wah', min: 0, max: 100}),
  Object.freeze({id: 's2', th: '100–400 ตร.ว.', en: '100–400 sq wah', short: '100–400 ว.', shortEn: '100–400 wah', min: 100, max: 400}),
  Object.freeze({id: 's3', th: '1–5 ไร่', en: '1–5 rai', short: '1–5 ไร่', shortEn: '1–5 rai', min: 400, max: 2000}),
  Object.freeze({id: 's4', th: '5–25 ไร่', en: '5–25 rai', short: '5–25 ไร่', shortEn: '5–25 rai', min: 2000, max: 10000}),
  Object.freeze({id: 's5', th: 'เกิน 25 ไร่', en: 'over 25 rai', short: '>25 ไร่', shortEn: '>25 rai', min: 10000, max: Infinity}),
]);
export const bandOf = id => SIZE_BANDS.find(b => b.id === id) || null;
export const sizeOf = wah => (Number.isFinite(wah) && wah > 0 ? SIZE_BANDS.find(b => wah <= b.max)?.id || '' : '');

/**
 * Symbol size on the map: one size for every offer (its size is said in words and drawn as a circle when it is open, so none is
 * drawn larger than another); radius = k(zoom), never below PIN_MIN_RADIUS. PIN_SCALE gives k by zoom; the legend and the
 * HTML pins use the same numbers.
 */
export const PIN_SCALE = Object.freeze([[6, 0.9], [8, 1.3], [10, 2.0], [12, 3.2], [14, 4.8], [16, 5.8], [18, 6.4]]);
export const PIN_MIN_RADIUS = 1.6;
export function pinK(zoom) {
  const s = PIN_SCALE;
  if (!(zoom > s[0][0])) return s[0][1];
  for (let i = 1; i < s.length; i++) if (zoom <= s[i][0]) return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (zoom - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
  return s.at(-1)[1];
}
/** Symbol radius in px at a zoom (the same for every listing). */
export const pinRadius = (_row, zoom) => Math.max(PIN_MIN_RADIUS, pinK(zoom) * 1.4);
/** The same size as a MapLibre expression: min(cap, `factor` × radius) + `add` px (zoom stays the top-level input). */
export function pinSizeExpression(factor = 1, add = 0, cap = 1e6) {
  const at = k => ['+', add, ['min', cap, ['*', factor, ['max', PIN_MIN_RADIUS, k * 1.4]]]];
  return ['interpolate', ['linear'], ['zoom'], ...PIN_SCALE.flatMap(([z, k]) => [z, at(k)])];
}
/** Size class kept for HTML pins and lists (one class: listings are drawn alike). */
export const pinSizeOf = () => 1;

/** Median of finite numbers (null for none). */
export function median(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
/** The price per square wah a row adds to the price measure; null for a row outside the plausible range. */
export const unitPriceOf = r => (Number.isFinite(r?.unitAsk) && r.unitAsk > 0 && !r.odd ? r.unitAsk : null);
/**
 * Prices per square wah of rows: n, median, range, and the two values the middle half lies between (q1, q3: each a price of the
 * selection — at least half of the prices are from q1 to q3); `odd` counts the rows left out as outside the plausible range.
 */
export function priceStats(rows) {
  const values = [];
  let odd = 0;
  for (const r of rows || []) { const v = unitPriceOf(r); if (v != null) values.push(v); else if (r?.odd) odd++; }
  values.sort((a, b) => a - b);
  const n = values.length, at = share => (n ? values[Math.max(0, Math.ceil(share * n) - 1)] : null);
  return {n, median: median(values), min: n ? values[0] : null, max: n ? values[n - 1] : null, q1: at(0.25), q3: at(0.75), odd};
}

/** The words that stand beside every median: “จาก 3 ประกาศ”. */
export const fromListings = n => T(`จาก ${num(n)} ประกาศ`, `from ${num(n)} ${plural(n, 'listing', 'listings')}`);
/** Why an area that holds offers carries no price: none of them is inside the plausible range. */
export const noUnitPrice = () => T('ยังไม่มีราคาต่อตารางวา', 'no price per square wah yet');

/* ---------- the date of an offer ---------- */

/** The day an offer was listed: “ลงประกาศ 23 ก.ย. 2569”; '' for a row without one. */
export function evidenceText(r) {
  const d = dateText(r?.date);
  return d ? T(`ลงประกาศ ${d}`, `listed ${d}`) : '';
}

/**
 * Importance of a row for labels: the mean of its percentile among all rows by the size it states and by its whole amount.
 * Ranking only — never shown as a figure.
 */
export function importanceScores(rows) {
  const pct = values => {
    const sorted = values.filter(v => Number.isFinite(v)).sort((a, b) => a - b);
    const n = sorted.length;
    return v => {
      if (!Number.isFinite(v) || !n) return null;
      let lo = 0, hi = n;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] <= v) lo = mid + 1; else hi = mid; }
      return lo / n;  // share of rows at or below v
    };
  };
  const sizePct = pct(rows.map(r => r.wah)), pricePct = pct(rows.map(r => r.ask));
  return rows.map(r => {
    const parts = [sizePct(r.wah), pricePct(r.ask)].filter(v => v !== null);
    return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
  });
}

/** The value a row adds to the count measure (1 listing); for price, its price per unit or null. */
export const rowValue = (r, metric = DEFAULT_METRIC) => (metric === 'price' ? unitPriceOf(r) : 1);
/** The value of an aggregate ({count, priceN, priceMedian}) under a measure: listings, or the median (null without a price). */
export const valueOf = (a, metric = DEFAULT_METRIC) => (metric === 'price' ? (a?.priceN >= 1 ? a.priceMedian : null) : a?.count || 0);

/** Every province of the area index, keyed by the production route code (/v3/citymeter/{code}). */
let PROVINCE_LIST = [];
export function setProvinces(list) { PROVINCE_LIST = Object.freeze((list || []).map(p => Object.freeze({code: p.id, dopa: p.code, th: p.name, en: p.nameEn}))); }
export const provinces = () => PROVINCE_LIST;
export const provinceByCode = code => PROVINCE_LIST.find(p => p.code === String(code || '').toUpperCase()) || null;
/** Accept a production code (BKK), a DOPA code (10) or an English/Thai name; returns the production code or ''. */
export const provinceCodeFrom = value => {
  const v = String(value || '').trim();
  const p = PROVINCE_LIST.find(x => x.code === v.toUpperCase() || x.dopa === v || x.en.toLowerCase() === v.toLowerCase() || x.th === v);
  return p ? p.code : '';
};
/** A province's name in the page's language (the data's own English; Thai when it has none). */
export const provinceName = code => { const p = provinceByCode(code); return p ? T(p.th, p.en || p.th) : code || ''; };

/** A usable coordinate inside Thailand's bounding box (never invented): any point the file carries for the row. */
export const hasPoint = r => Number.isFinite(r?.latitude) && Number.isFinite(r?.longitude) &&
  r.latitude >= 5 && r.latitude <= 21 && r.longitude >= 97 && r.longitude <= 106;
/**
 * The seller set this point on a map or wrote it as coordinates (drawn filled, as a listing's own pin is in every demo of
 * listings). Otherwise it comes from a map search link in the offer: near the plot at best, drawn hollow and given no circle.
 */
export const isPlaced = r => hasPoint(r) && r.pinId !== 'map_query';
/** Where a row's marker stands: the point its seller gave. */
export const markerOf = r => [r?.longitude, r?.latitude];
/** A second offer of a plot another row stands for: visible under that row, in no total. */
export const isDuplicate = r => Boolean(r?.dupOf);

const lower = v => String(v || '').toLocaleLowerCase('th-TH');

/* ---------- the size of a plot ---------- */

export const SQM_PER_WAH = 4, WAH_PER_RAI = 400, WAH_PER_NGAN = 100;
/** ไร่, งาน and ตร.ว. of a size in square wah ({rai, ngan, wah}; wah keeps one decimal). */
export function raiParts(wah) {
  const v = Math.round(wah * 10) / 10, rai = Math.floor(v / WAH_PER_RAI), ngan = Math.floor((v - rai * WAH_PER_RAI) / WAH_PER_NGAN);
  return {rai, ngan, wah: Math.round((v - rai * WAH_PER_RAI - ngan * WAH_PER_NGAN) * 10) / 10};
}
/** “2 ไร่ 1 งาน 74 ตร.ว.” / “2 rai 1 ngan 74 sq wah”: the size as a deed writes it. */
export function sizeText(wah) {
  if (!Number.isFinite(wah) || wah <= 0) return '';
  const p = raiParts(wah);
  return [[p.rai, 'ไร่', 'rai'], [p.ngan, 'งาน', 'ngan'], [p.wah, 'ตร.ว.', 'sq wah']].filter(([n]) => n > 0).map(([n, th, en]) => `${dec(n)} ${T(th, en)}`).join(' ');
}
/** The same size in square metres (hectares from one hectare up, English only). */
export function metricSizeText(wah) {
  if (!Number.isFinite(wah) || wah <= 0) return '';
  const sqm = wah * SQM_PER_WAH;
  return EN() && sqm >= 10000 ? `${dec(Math.round(sqm / 100) / 100)} ha` : T(`${num(Math.round(sqm))} ตร.ม.`, `${num(Math.round(sqm))} sq m`);
}
/** The words an offer is listed under: “ที่ดิน 2 ไร่ 1 งาน 74 ตร.ว.”. Never a title or a line of a listing page. */
export const rowName = r => T(`ที่ดิน ${sizeText(r.wah)}`, `Land, ${sizeText(r.wah)}`);
/** An offer counts as beside a main road, for the search by a road's name, up to this distance (m, straight line). */
export const NEAR_ROAD_M = 1000;
export const capital = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);

/** A road as the page writes it: its name, a highway by its number (“ทล.325”), or its kind when the map has neither. */
const ROAD_KINDS = {motorway: ['ทางหลวงพิเศษ', 'motorway'], trunk: ['ถนนสายหลัก', 'trunk road'], primary: ['ถนนสายหลัก', 'main road'], secondary: ['ถนนสายรอง', 'secondary road'], tertiary: ['ถนนเชื่อมย่าน', 'connecting road']};
export function roadText(road) {
  if (!road) return '';
  const [th, en] = ROAD_KINDS[road.kind] || ROAD_KINDS.primary, number = road.ref ? T(`ทล.${road.ref}`, `Highway ${road.ref}`) : '';
  return EN() ? road.nameEn || number || road.name || en : road.name || number || th;
}

/** A station as the page writes it: “สถานีหลักหก” / “Lak Hok station”. */
export const stationText = rail => (rail ? T(`สถานี${rail.name}`, rail.nameEn ? `${rail.nameEn} station` : rail.name) : '');

/**
 * Decode data/listings.json into row objects plus dictionaries. `rows` of the file are lists in the order of `fields`.
 * `index` is the area index (js/areas.js#buildAreaIndex): every district code must exist there. `only`: the rows a part of the
 * register has brought (js/shell/parts.js) — the same rows again, with their exact points.
 */
export function decodeDataset(json, index, only = null) {
  if (!Array.isArray(json?.rows) || !Array.isArray(json.fields) || !json.meta) throw new Error('Invalid land dataset');
  const F = Object.fromEntries(json.fields.map((k, i) => [k, i]));
  const groups = (json.ages || []).map((g, i) => ({...g, index: i, series: seriesOf(g.id), label: T(g.th, g.en), short: T(g.short || g.th, g.shortEn || g.en)}));
  const groupOf = date => groups[date >= json.meta.ages.y1 ? 0 : date >= json.meta.ages.y2 ? 1 : 2];
  const sites = json.sites || [], roads = json.roads || [], stations = json.stations || [], pins = json.pins || [];
  const siteName = s => T(s?.name || '', s?.nameEn || s?.name || '');
  const sources = sites.map(s => ({kind: 'portal', name: siteName(s), url: s.url, listed: s.offers, review: 0}));
  const rows = [];
  let dropped = 0;
  for (const i of only || json.rows.keys()) {
    const x = json.rows[i], area = x[F.district] || '', province = x[F.province] || '';
    if (area && !index?.byId.has(area)) { dropped++; continue; }
    const group = groupOf(x[F.date]), site = sites[x[F.site]], key = x[F.key], road = roads[x[F.road]];
    const row = {
      id: x[F.id], index: i, group: group.index, groupId: group.id, series: group.series, dupOf: x[F.dupOf] || '', odd: Boolean(x[F.odd]),
      siteKind: 'portal', site: siteName(site), url: safeURL(/^https:/.test(key) ? key : site?.link ? site.link.replace('{n}', key) : ''),
      wah: x[F.area], size: sizeOf(x[F.area]), ask: x[F.ask], unitAsk: x[F.per], date: x[F.date],
      area, province, sub: x[F.sub] || '',
      longitude: Number.isFinite(x[F.lon]) ? x[F.lon] : null, latitude: Number.isFinite(x[F.lat]) ? x[F.lat] : null, pinId: pins[x[F.pin]]?.id || '',
      road: road ? {kind: road[0], name: road[1], ref: road[2], nameEn: road[3], m: x[F.roadM]} : null,
      rail: x[F.rail] >= 0 && stations[x[F.rail]] ? {id: stations[x[F.rail]][0], name: stations[x[F.rail]][1], nameEn: stations[x[F.rail]][2], m: x[F.railM]} : null,
    };
    row.name = rowName(row);
    row.alt = row.id;
    const a = area ? index.byId.get(area) : null, p = province ? PROVINCE_LIST.find(q => q.code === province) : null, b = bandOf(row.size);
    row.haystack = lower([row.id, row.name, row.site, row.sub, ...(row.road && row.road.m <= NEAR_ROAD_M ? [row.road.name, row.road.nameEn] : []), a?.name, a?.nameEn, p?.th, p?.en, group.th, group.en, b?.th, b?.en].filter(Boolean).join(' '));
    rows.push(row);
  }
  const scores = importanceScores(rows);
  rows.forEach((r, i) => { r.importance = scores[i]; });
  // The duplicates of a row, by the id of the row that stands for them (a duplicate whose row is not in the file stands alone).
  const byId = new Map(rows.map(r => [r.id, r])), dups = new Map();
  if (!only) for (const r of rows) {
    if (!r.dupOf) continue;
    if (!byId.has(r.dupOf)) { r.dupOf = ''; continue; }
    if (!dups.has(r.dupOf)) dups.set(r.dupOf, []);
    dups.get(r.dupOf).push(r);
  }
  return {meta: json.meta, rows, groups, sources, dropped, dups, hasPrices: rows.some(r => unitPriceOf(r) != null), hasPoints: rows.some(hasPoint)};
}

/**
 * `rows`, each followed by the duplicates the sheet groups under it (`dups`: decodeDataset): what a list, the table
 * and the map show. Totals are always taken from `rows` themselves.
 */
export function withDuplicates(rows, dups) {
  if (!dups?.size) return rows;
  const out = [];
  for (const r of rows) { out.push(r); const d = dups.get(r.id); if (d) out.push(...d); }
  return out;
}

/**
 * Shared filter used by map, counters, charts, panel and table. f = {search, group, size, province}: `group` the age of the
 * offer, `size` its band. A duplicate is in no selection: it is shown under the row it repeats. Area selection and area focus
 * are applied by the caller (row scopes, see app.js).
 */
export function filterRows(rows, f = {}) {
  // Every word of the search, anywhere in the row's id, words, site, road, subdistrict, area, age or size.
  const terms = lower(f.search).trim().split(/\s+/).filter(Boolean);
  return rows.filter(r => {
    if (isDuplicate(r)) return false;
    if (f.group && r.groupId !== f.group) return false;
    if (f.size && r.size !== f.size) return false;
    if (f.province && r.province !== f.province) return false;
    return terms.every(t => r.haystack.includes(t));
  });
}

/** Totals for a selection: offers, points, districts, provinces, links and the price measure. */
export function summarize(rows) {
  let points = 0, links = 0;
  const areas = new Set(), provinces = new Set();
  for (const r of rows) {
    if (hasPoint(r)) points++;
    if (r.area) areas.add(r.area);
    if (r.province) provinces.add(r.province);
    if (r.url) links++;
  }
  const price = priceStats(rows);
  return {count: rows.length, points, links, areas: areas.size, provinces: provinces.size, priceN: price.n, priceMedian: price.median, price};
}

/** Offers and prices per square wah per age group for a selection (every group listed, zero kept as a measured 0). */
export function mixOf(rows, groups) {
  const byGroup = groups.map(g => ({id: g.id, index: g.index, series: g.series, th: g.th, label: g.label, short: g.short, count: 0, priceN: 0}));
  for (const r of rows) { const g = byGroup[r.group]; g.count++; if (unitPriceOf(r) != null) g.priceN++; }
  return {byGroup};
}

/** Offers and prices per square wah in each size band ({id, label, short, count, price: priceStats}). */
export function sizeMixOf(rows) {
  return SIZE_BANDS.map(b => { const mine = rows.filter(r => r.size === b.id); return {...b, label: T(b.th, b.en), shortLabel: T(b.short, b.shortEn), count: mine.length, price: priceStats(mine)}; });
}

export function safeURL(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !/(^|\.)github(usercontent)?\.com$/.test(u.hostname) ? u.href : ''; }
  catch { return ''; }
}

/**
 * CityMETER production deep links of a place. Production has no dataset of this kind yet (`d` in the address of this
 * page is this repository's proposal), so the link opens the place alone.
 */
export const PRODUCTION = 'https://landometer.com/v3/citymeter';
export function productionLink({province = '', area = ''} = {}) {
  if (!province) return PRODUCTION;
  if (area) return `${PRODUCTION}/${province}/D/${area}`;
  return `${PRODUCTION}/${province}`;
}
