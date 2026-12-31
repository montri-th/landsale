/**
 * Reading-panel view models. Pure: no DOM, no map.
 *
 * Every profile reads `scopeRows` (filters before any area selection) so ranks and comparisons keep the whole selection as
 * reference. A row is one plot offered for sale; the default measure is the median asking price per square wah (from one offer
 * up, n and range stated), the other offers (“ประกาศ”). District membership is the code the sheet records, checked against the
 * seller's point; nothing is joined by a name here. `scopeRows` never holds a duplicate (js/model.js#filterRows): a list adds
 * the duplicates under the rows they repeat (`dups`), a total never does.
 */
import {mixOf, sizeMixOf, hasPoint, valueOf, priceStats, unitPriceOf, withDuplicates, DEFAULT_METRIC} from './model.js';
import {summarizeAreas, byMetric, levelWords} from './areas.js';

/** Lists and the table: by price per square wah, the highest first; offers outside the plausible range last. Equal ones: the newest first, then the id. */
export const listOrder = (a, b) => (unitPriceOf(b) ?? 0) - (unitPriceOf(a) ?? 0) || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Districts of a selection ranked by the measure (ties: the other figures, then name). */
export function rankAreas(rows, index, {province = '', metric = DEFAULT_METRIC} = {}) {
  return summarizeAreas(rows, index, {province}).map(a => ({...a, value: valueOf(a, metric)})).sort(byMetric(metric));
}

/** Where the offers of a selection were seen: the sites by name, most offers first. */
export function sourcesOf(rows) {
  const portals = new Map();
  for (const r of rows) portals.set(r.site, (portals.get(r.site) || 0) + 1);
  return {portals: [...portals].map(([name, count]) => ({name, count})).sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1))};
}

export function buildOverview(scopeRows, index, {province = '', groups = [], metric = DEFAULT_METRIC} = {}) {
  return {ranking: rankAreas(scopeRows, index, {province, metric}), mix: mixOf(scopeRows, groups), sizes: sizeMixOf(scopeRows), sources: sourcesOf(scopeRows),
    count: scopeRows.length, price: priceStats(scopeRows)};
}

/**
 * EVID-05 state of a district in a selection: `measured` with rows; `measured_zero` when the cohort has rows there that
 * the other filters leave out; `out_of_scope` when the cohort has no row there — the register was collected town by
 * town, so a district without a listing was not found to be empty.
 */
const selectionState = (count, inCohort) => (count ? 'measured' : inCohort ? 'measured_zero' : 'out_of_scope');

export function buildAreaProfile(scopeRows, areaId, index, groups, {metric = DEFAULT_METRIC, cohortAreas = null, dups = null} = {}) {
  const area = index.byId.get(areaId);
  if (!area) return null;
  const ranking = rankAreas(scopeRows, index, {metric});
  const measured = a => (metric === 'price' ? a.value != null : a.value > 0);
  const inProvince = ranking.filter(a => a.province === area.province);
  const mine = scopeRows.filter(r => r.area === areaId);
  // Share of the province's listings in the scope (rows with a district and rows the sheet places at province level only).
  const provinceRows = scopeRows.filter(r => r.province === area.province);
  const me = ranking.find(a => a.id === areaId);
  // Competition ranks: districts with the same value share a rank (“อันดับ 3 (ร่วม)”), never split by a tiebreak.
  const rankIn = list => {
    const m = list.filter(measured);
    if (!me || !measured(me)) return {rank: null, of: m.length, tied: false};
    return {rank: 1 + m.filter(a => a.value > me.value).length, of: m.length, tied: m.filter(a => a.value === me.value).length > 1};
  };
  const nat = rankIn(ranking), prv = rankIn(inProvince);
  return {
    area, words: levelWords(area.province), metric, value: me ? me.value : valueOf({count: 0, priceN: 0}, metric), count: mine.length,
    coverageState: selectionState(mine.length, cohortAreas ? cohortAreas.has(areaId) : false), scopeCount: scopeRows.length,
    rank: nat.rank, rankOf: nat.of, rankTied: nat.tied,
    rankProvince: prv.rank, rankProvinceOf: prv.of, rankProvinceTied: prv.tied,
    provinceCount: provinceRows.length, share: provinceRows.length ? (mine.length / provinceRows.length) * 100 : null,
    price: priceStats(mine), provincePrice: priceStats(provinceRows),
    points: mine.filter(hasPoint).length, ...mixOf(mine, groups), sizes: sizeMixOf(mine), sources: sourcesOf(mine),
    // The list: the district's rows, each followed by the duplicates the sheet groups under it (never in `count`).
    rows: withDuplicates([...mine].sort(listOrder), dups),
  };
}

/** An offer in detail: its district, its age group, and the other offers of the scope in its district. */
export function buildListingDetail(row, {scopeRows, index, groups, dups = null, parent = null}) {
  if (!row) return null;
  const area = row.area ? index.byId.get(row.area) || null : null;
  const sameArea = row.area ? scopeRows.filter(r => r.area === row.area && r.id !== row.id) : [];
  // `parent`: the row this one repeats (a duplicate) · `duplicates`: the rows the sheet groups under this one.
  return {row, area, words: levelWords(row.province), group: groups[row.group], parent, duplicates: dups?.get(row.id) || [],
    sameArea: {count: sameArea.length, price: priceStats(sameArea)}};
}
