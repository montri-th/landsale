/**
 * CityMETER · Land for Sale — the names a reader of this page may type (js/shell/finder.js lists them and opens what they name).
 * A main road finds every offer within NEAR_ROAD_M of it, a subdistrict every offer whose site names it; an offer is found by
 * its size and its district (“ที่ดิน 2 ไร่ สันทราย”) or by its number.
 */
import {provinces, setProvinces, decodeDataset, NEAR_ROAD_M} from './model.js';
import {buildAreaIndex} from './areas.js';

export const SEARCH_KINDS = Object.freeze([{id: 'road', auto: true}, {id: 'sub', auto: true}, {id: 'listing'}]);
/** Words a name may begin with, or carry, that people add or leave out; an array is one word written several ways. */
export const SEARCH_HEADS = Object.freeze([['ที่ดินเปล่า', 'ที่ดิน', 'แปลง', 'land', 'plot'], ['ถนน', 'ถ.'], ['ตำบล', 'ต.', 'แขวง']]);
export const SEARCH_HINT = 'ลองชื่อถนน ตำบล เขต/อำเภอ หรือจังหวัด';

/** Every entry, the few groups first, then the places. */
export function* searchEntries({data, index}) {
  const byCode = new Map(provinces().map(p => [p.code, p])), places = new Map();
  const within = r => {
    const key = r.area || r.province || '';
    if (!places.has(key)) { const a = r.area ? index.byId.get(r.area) : null, p = byCode.get(r.province); places.set(key, [a?.name, a?.nameEn, p?.th, p?.en]); }
    return places.get(key);
  };
  const roads = new Map(), subs = new Map();
  const add = (map, key, r, more) => { if (!map.has(key)) map.set(key, {n: 0, provinces: new Set(), ...more}); const x = map.get(key); x.n++; if (r.province) x.provinces.add(r.province); };
  for (const r of data.rows) {
    if (r.dupOf) continue;
    if (r.road?.name && r.road.m <= NEAR_ROAD_M) add(roads, r.road.name, r, {nameEn: r.road.nameEn || ''});
    if (r.sub) add(subs, `${r.sub}|${r.area}`, r, {name: r.sub, within: within(r), area: r.area, province: r.province});
  }
  for (const [name, x] of roads) if (x.n > 1) yield {id: name, kind: 'road', name, nameEn: x.nameEn || undefined, n: x.n, provinces: x.provinces, weight: x.n};
  for (const [key, x] of subs) yield {id: key, kind: 'sub', name: x.name, n: x.n, within: x.within, province: x.province || '', area: x.area || '', weight: x.n};
  for (const r of data.rows) yield {id: r.id, kind: 'listing', name: r.name, within: within(r), province: r.province || '', area: r.area || '', weight: r.importance || 0, row: r, aka: r.sub ? [r.sub] : undefined};
}

/** The line under a name: what it is and where. Thai; an English page translates it part by part. */
export function searchNote(entry, {data, index}) {
  if (entry.kind === 'road') return ['ถนน', `${entry.n} ประกาศ`].join(' · ');
  const r = entry.row || entry, a = r.area ? index.byId.get(r.area) : null, p = provinces().find(x => x.code === r.province);
  return [entry.kind === 'sub' ? 'ตำบล/แขวง' : 'ประกาศขาย', a?.name, p?.th, entry.kind === 'sub' ? `${entry.n} ประกาศ` : ''].filter(Boolean).join(' · ');
}

/** The address a name opens, in the shared grammar (js/shell/url.js). */
export function searchAddress(entry) {
  if (entry.kind === 'road') return `f.search=${encodeURIComponent(entry.id)}`;
  if (entry.kind === 'sub') return `at=${entry.province}/D/${entry.area}&f.search=${encodeURIComponent(entry.name)}`;
  return `e=${entry.kind}:${encodeURIComponent(entry.id)}`;
}

/** The files the names come from, and how they are read, for the pictures and titles of shared links. */
export const SEARCH_FILES = Object.freeze({rows: 'data/listings.json', index: 'data/area-index.json'});
export function searchContext({rows, index: raw}) { setProvinces(raw.provinces); const index = buildAreaIndex(raw); return {data: decodeDataset(rows, index), index}; }
