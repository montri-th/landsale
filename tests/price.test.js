/** The measures of the page: a price per square wah, a size as people say it, the bands of size, and what a filter keeps. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.js';
import {unitPriceOf, priceStats, sizeText, metricSizeText, sizeOf, sizeMixOf, filterRows, isPlaced, hasPoint, roadText, SIZE_BANDS, NEAR_ROAD_M} from '../js/model.js';
import {setLanguage} from '../js/words.js';

const {data} = load(), k = data.meta.counts, rows = filterRows(data.rows, {});
const row = (unitAsk, extra = {}) => ({unitAsk, odd: false, ...extra});

test('a price per square wah comes from an offer inside the range only; the median trims nothing and says how many it left out', () => {
  assert.deepEqual([unitPriceOf(row(5000)), unitPriceOf(row(0)), unitPriceOf(row(5000, {odd: true})), unitPriceOf({})], [5000, null, null, null]);
  const s = priceStats([row(1000), row(3000), row(2000), row(90000), row(7, {odd: true})]);
  assert.deepEqual([s.n, s.median, s.min, s.max, s.q1, s.q3, s.odd], [4, 2500, 1000, 90000, 1000, 3000, 1]);
  assert.deepEqual(priceStats([]), {n: 0, median: null, min: null, max: null, q1: null, q3: null, odd: 0});
  const all = priceStats(rows); assert.deepEqual([all.n, Math.round(all.median), all.odd], [k.priced, k.median, k.odd]);
});

test('a size is said in rai, ngan and square wah, and in square metres; never in hectares', () => {
  assert.equal(sizeText(1), '1 ตร.ว.'); assert.equal(sizeText(100), '1 งาน'); assert.equal(sizeText(400), '1 ไร่'); assert.equal(sizeText(952), '2 ไร่ 1 งาน 52 ตร.ว.');
  assert.equal(sizeText(52.4), '52.4 ตร.ว.'); assert.equal(sizeText(0), '');
  assert.match(metricSizeText(400), /1,600/);
  setLanguage('en'); try { assert.equal(sizeText(952), '2 rai 1 ngan 52 sq wah'); } finally { setLanguage('th'); }
  for (const r of rows.slice(0, 400)) assert.doesNotMatch(sizeText(r.wah) + metricSizeText(r.wah), /เฮกตาร์|NaN|undefined/);
});

test('five bands of size without a gap: every offer is in one, and the bands add up', () => {
  assert.deepEqual(SIZE_BANDS.map(b => b.id), ['s1', 's2', 's3', 's4', 's5']);
  assert.deepEqual([sizeOf(100), sizeOf(100.1), sizeOf(400), sizeOf(2000), sizeOf(10000), sizeOf(10001)], ['s1', 's2', 's2', 's3', 's4', 's5']);
  const mix = sizeMixOf(rows);
  assert.equal(mix.reduce((n, b) => n + b.count, 0), rows.length);
  for (const b of mix) assert.deepEqual([b.price.n, Math.round(b.price.median)], [k.bands[b.id].n, k.bands[b.id].median], b.id);
  assert.ok(mix[0].price.median > mix[2].price.median && mix[2].price.median > mix[4].price.median, 'small plots ask more a square wah: the reason the page compares within a band');
});

test('the filters: a size, a time, a province, and every word of a search', () => {
  assert.equal(filterRows(data.rows, {size: 's5'}).length, rows.filter(r => r.wah > 10000).length);
  assert.equal(filterRows(data.rows, {province: 'CBI'}).length, rows.filter(r => r.province === 'CBI').length);
  assert.equal(['y1', 'y2', 'y3'].reduce((n, g) => n + filterRows(data.rows, {group: g}).length, 0), rows.length);
  const found = filterRows(data.rows, {search: 'พัทยา'}); assert.ok(found.length > 0 && found.every(r => r.haystack.includes('พัทยา')));
  assert.equal(filterRows(data.rows, {search: rows[7].id.toLowerCase()})[0].id, rows[7].id);
});

test('a point from a map search link is approximate; a road is a word of an offer only when it is near', () => {
  const some = rows.find(r => r.pinId === 'map_query'), sure = rows.find(r => r.pinId === 'seller_map');
  assert.deepEqual([hasPoint(some), isPlaced(some), isPlaced(sure)], [true, false, true]);
  assert.equal(rows.filter(r => !isPlaced(r)).length, k.pins.map_query);
  const near = rows.find(r => r.road.name && r.road.m <= NEAR_ROAD_M), far = rows.find(r => r.road.name && r.road.m > 3 * NEAR_ROAD_M && !(r.sub + r.name).includes(r.road.name));
  assert.ok(near.haystack.includes(near.road.name.toLowerCase())); assert.ok(!far.haystack.includes(far.road.name.toLowerCase()));
  assert.ok(roadText(near.road));
});
