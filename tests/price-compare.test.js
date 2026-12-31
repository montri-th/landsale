/** One place set against a wider one: always within a band of plot size, with a range, and silent when there is too little. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, text} from './helpers.js';
import {comparePrices, likeForLike, SAY_MIN_N, LIKE_BAND_N} from '../js/price-compare.js';
import {likeLine} from '../js/panel.js';
import {filterRows, unitPriceOf} from '../js/model.js';
import {setLanguage} from '../js/words.js';

const {data} = load(), rows = filterRows(data.rows, {}), offer = (id, unitAsk, size = 's2', extra = {}) => ({id, unitAsk, size, area: 'A', province: 'P', ...extra});

test('size for size: the middle of the ratios to the median of the same band, and between which two of them it can lie', () => {
  const wide = [...Array.from({length: 20}, (_, i) => offer(`w${i}`, 1000, 's1')), ...Array.from({length: 20}, (_, i) => offer(`v${i}`, 100, 's5'))];
  const here = [...Array.from({length: 6}, (_, i) => offer(`h${i}`, 2000, 's1')), ...Array.from({length: 6}, (_, i) => offer(`g${i}`, 200, 's5'))];
  assert.deepEqual(likeForLike(here, wide), {n: 12, ratio: 2, lo: 2, hi: 2}, 'twice the price in both bands is twice, however different the bands are');
  assert.equal(likeForLike(here.slice(0, SAY_MIN_N - 1), wide), null, 'too few offers: nothing is said');
  assert.equal(likeForLike(here, wide.slice(0, LIKE_BAND_N - 1)), null, 'a band with too few offers in the wider place is no yardstick');
  const split = [...Array.from({length: 8}, (_, i) => offer(`a${i}`, 700 + i, 's1')), ...Array.from({length: 8}, (_, i) => offer(`b${i}`, 230 + i, 's5'))], x = likeForLike(split, wide);
  assert.ok(x.lo < 1 && x.hi > 1, 'small plots below and large ones above: the range holds “no difference”');
});

test('the sentence: higher or lower only when the whole range says so; else it cannot be told; always labelled an inference with its n', () => {
  const say = x => text(likeLine(x, 'ชลบุรี'));
  assert.match(say({n: 38, ratio: 1.8, lo: 1.1, hi: 2.1}), /^ข้ออนุมาน เทียบแปลงขนาดเดียวกัน ที่นี่ขอสูงกว่าชลบุรีราว 80% \(ช่วงที่เป็นไปได้ 10 ถึง 110% · 38 ประกาศ\)$/);
  assert.match(say({n: 631, ratio: 4.4, lo: 3.97, hi: 4.8}), /ที่นี่ขอราว 4\.4 เท่าของชลบุรี \(ช่วงที่เป็นไปได้ 4–4\.8 เท่า · 631 ประกาศ\)/, 'from twice up in times, not per cent');
  assert.match(say({n: 12, ratio: 0.7, lo: 0.6, hi: 0.9}), /ขอต่ำกว่าชลบุรีราว 30% \(ช่วงที่เป็นไปได้ −40 ถึง −10%/);
  assert.match(say({n: 12, ratio: 1.3, lo: 0.8, hi: 2}), /ยังบอกไม่ได้ว่าที่นี่ขอต่างจากชลบุรี/);
  assert.match(say({n: 200, ratio: 1.02, lo: 0.95, hi: 1.08}), /ขอใกล้เคียงชลบุรี \(200 ประกาศ\)/);
  assert.equal(likeLine(null, 'x'), '');
  setLanguage('en'); try { assert.match(text(likeLine({n: 12, ratio: 1.3, lo: 0.8, hi: 2}, 'Chon Buri')), /^Inference Size for size, listings here cannot be told apart from Chon Buri yet/); } finally { setLanguage('th'); }
});

test('shipped: every district with enough offers gets a sentence that holds its own figures, in both languages', () => {
  const byArea = new Map(), byProvince = new Map();
  for (const r of rows) { (byArea.get(r.area) || byArea.set(r.area, []).get(r.area)).push(r); (byProvince.get(r.province) || byProvince.set(r.province, []).get(r.province)).push(r); }
  let said = 0;
  for (const list of byArea.values()) {
    const x = likeForLike(list, byProvince.get(list[0].province)); if (!x) continue; said++;
    assert.ok(x.lo <= x.ratio && x.ratio <= x.hi && x.n <= list.length);
    for (const lang of ['th', 'en']) { setLanguage(lang); try { assert.doesNotMatch(text(likeLine(x, 'REF')), /NaN|undefined|Infinity/); } finally { setLanguage('th'); } }
  }
  assert.ok(said > 150, `${said} districts`);
});

test('an offer is set against the others of its place, never against itself', () => {
  const alone = [offer('one', 5000), offer('two', 9000, 's2', {area: 'B'})], c = comparePrices(alone, {row: alone[0], area: 'A', province: 'P'});
  assert.equal(c.alone, 'area'); assert.deepEqual(c.levels.map(l => l.id), ['listing', 'province', 'country']);
  assert.equal(comparePrices([offer('x', null)], {}), null);
  assert.equal(c.levels.at(-1).stats.n, 2); assert.equal(unitPriceOf(alone[0]), 5000);
});
