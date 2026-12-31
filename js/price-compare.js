/**
 * A price against its surroundings, plots of one size band only: the same three figures — the median, the lowest and highest,
 * how many offers — for the offer on view, its district, its province and the whole country, and one reading of what the
 * difference means.
 *
 * The rows are the offers under the filters on view without the province filter (never a duplicate), narrowed to the size band
 * of the offer by the caller, so every level counts the same kind of plot. A small plot is never set against a large one.
 *
 * The reading is an inference and the page labels it so. It compares the offer with the nearest wider level that holds
 * SAY_MIN_N prices: how far apart they are (`diff`), and how many offers of that level ask as much or more (or as little or
 * less) (`within` of `of`). Within NEAR_SHARE of each other the two count as about the same.
 *
 * likeForLike sets a district or a province against a wider place the same way: every offer against the median of its own size
 * band there, then the median of those ratios. A place with many small plots is not called dear because its plots are small.
 *
 * Pure: no DOM, no words (js/panel.js writes them), every figure computed from the rows.
 */
import {priceStats, unitPriceOf, median} from './model.js';

/** Medians closer than this share of the wider one read as about the same. */
export const NEAR_SHARE = 0.1;
/** The fewest prices the wider side of a reading must hold. */
export const SAY_MIN_N = 5;

const pricesOf = rows => rows.map(unitPriceOf).filter(v => v != null);

/** What the difference between `here` and the wider level means: {base, ref, diff, ratio, side, within, of, n} | null. */
function readingOf(base, wider) {
  const own = base.id === 'listing';
  if (!base.stats.n || (!own && base.stats.n < SAY_MIN_N)) return null;
  const ref = wider.find(l => l.stats.n >= SAY_MIN_N && (own || l.stats.n > base.stats.n));
  if (!ref) return null;
  const ratio = base.stats.median / ref.stats.median, diff = ratio - 1;
  const side = Math.abs(diff) < NEAR_SHARE ? 'near' : diff > 0 ? 'higher' : 'lower';
  const within = own ? ref.prices.filter(v => (side === 'higher' ? v >= base.stats.median : v <= base.stats.median)).length
    : base.prices.filter(v => v <= ref.stats.median).length;
  return {base: base.id, ref: ref.id, diff, ratio, side, within, of: own ? ref.stats.n : base.stats.n, n: base.stats.n};
}

/**
 * The levels of one view, the narrowest first. place: {row?, area?, province?} (codes) — a listing, a district or a province.
 * → {levels: [{id: 'listing' | 'area' | 'province' | 'country', stats, same}], reading, alone, min, max} | null when no listing of
 * the country has a price. `same`: the level holds the same prices as the one before it (its place is the only one priced). A
 * listing is never set against itself: a district or province where nothing else has a price is left out, and `alone` names the
 * widest such level.
 */
export function comparePrices(rows, {row = null, area = '', province = ''} = {}) {
  const list = Array.isArray(rows) ? rows : [], country = priceStats(list);
  if (!country.n) return null;
  const level = (id, members) => ({id, stats: priceStats(members), prices: pricesOf(members)});
  const levels = [];
  if (row) levels.push(level('listing', [row]));
  let alone = '';
  const add = (id, members) => { const l = level(id, members); if (row && !members.some(r => r !== row && unitPriceOf(r) != null)) alone = id; else levels.push(l); };
  if (area) add('area', list.filter(r => r.area === area));
  if (province) add('province', list.filter(r => r.province === province));
  levels.push(level('country', list));
  levels.forEach((l, i) => { const before = levels[i - 1]; l.same = Boolean(before) && before.id !== 'listing' && before.stats.n > 0 && before.stats.n === l.stats.n; });
  const reading = readingOf(levels[0], levels.slice(1));
  return {levels: levels.map(({id, stats, same}) => ({id, stats, same})), reading, alone, min: country.min, max: country.max};
}

/** A band of the wider place counts from this many offers. */
export const LIKE_BAND_N = 5;
/**
 * How the offers of a place ask beside those of a wider place, size by size: {n, ratio} — n offers of `here` whose size band holds
 * LIKE_BAND_N offers of `wider` or more, and the median of (price ÷ the median of that band in `wider`) — or null under SAY_MIN_N.
 */
export function likeForLike(here, wider) {
  const bands = new Map(), ratios = [];
  for (const r of wider) { const v = unitPriceOf(r); if (v != null) { if (!bands.has(r.size)) bands.set(r.size, []); bands.get(r.size).push(v); } }
  const middle = new Map([...bands].filter(([, v]) => v.length >= LIKE_BAND_N).map(([k, v]) => [k, median(v)]));
  for (const r of here) { const v = unitPriceOf(r), m = middle.get(r.size); if (v != null && m) ratios.push(v / m); }
  if (ratios.length < SAY_MIN_N) return null;
  ratios.sort((a, b) => a - b);
  // the middle ratio, and between which two of them the middle can lie (order statistics, 90 %): small and large plots of one
  // district often stand far apart, and one number between them would say too much
  const n = ratios.length, half = 0.8224 * Math.sqrt(n), at = k => ratios[Math.min(n, Math.max(1, k)) - 1];
  return {n, ratio: median(ratios), lo: at(Math.floor(n / 2 - half)), hi: at(Math.ceil(n / 2 + 1 + half))};
}
