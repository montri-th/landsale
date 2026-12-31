/**
 * What the panels say of plots on offer.
 *   scope     every offer of the file is on the page; an offer outside the range is shown and is in no median
 *   words     an asking price, never a market price, a valuation or a sale; never a plot that is free or still for sale
 *   source    every offer names its site and leads back to the page it stands on
 *   circle    said to be a size, not a shape or a boundary, wherever it is drawn
 *   language  an English view carries no Thai outside a name marked as Thai
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, load, loadIn, readJSON, text} from './helpers.js';
import {filterRows, summarize, unitWords, unitPriceOf, sizeMixOf, isPlaced, DEFAULT_METRIC} from '../js/model.js';
import {summarizeAreaInsight} from '../js/area-insight.js';
import {buildOverview, buildAreaProfile, buildListingDetail, listOrder} from '../js/profile-model.js';
import {renderOverview, renderArea, renderListing, listingList, changeSection, checklistSection, sizeTable} from '../js/panel.js';
import {comparePrices, likeForLike} from '../js/price-compare.js';
import {contextActions} from '../js/ask.js';
import {fillOf} from '../js/pins.js';
import {buildFixedRamp} from '../js/scales.js';
import {searchEntries, searchAddress} from '../js/find.js';
import {setLanguage} from '../js/words.js';

const {data, index} = load(), english = loadIn('en'), k = data.meta.counts, rows = filterRows(data.rows, {});
const look = {metric: 'price', ramp: buildFixedRamp(rows.map(unitPriceOf))}, history = readJSON('data/history.json'), official = readJSON('data/official.json'), checklist = readJSON('data/checklist.json');
const inLang = (lang, fn) => { setLanguage(lang); try { return fn(lang === 'en' ? english : {data, index}); } finally { setLanguage('th'); } };
const ctxOf = (d, extra = {}) => ({meta: d.data.meta, unit: unitWords(DEFAULT_METRIC), index: d.index, hasPrices: true, hasPoints: true, fill: r => fillOf(r, look), sources: d.data.sources, history, official, checklist, countrySizes: sizeMixOf(d.data.rows), ...extra});
const overview = d => { const r = filterRows(d.data.rows, {}); return renderOverview({insight: summarizeAreaInsight(r, d.index, {}), summary: summarize(r), overview: buildOverview(r, d.index, {groups: d.data.groups}), focusMode: 'none', ctx: ctxOf(d)}); };
const district = (d, id) => { const r = filterRows(d.data.rows, {}), here = r.filter(x => x.area === id), code = here[0].province, wide = r.filter(x => x.province === code);
  return renderArea(buildAreaProfile(r, id, d.index, d.data.groups, {dups: d.data.dups}), () => '#000000', ctxOf(d, {provinceSizes: sizeMixOf(wide), like: {province: likeForLike(here, wide.filter(x => x.area !== id)), country: likeForLike(here, r)}})); };
const offer = (d, id) => { const r = filterRows(d.data.rows, {}), row = d.data.rows.find(x => x.id === id); return renderListing(buildListingDetail(row, {scopeRows: r, index: d.index, groups: d.data.groups, dups: d.data.dups}), ctxOf(d, {compare: comparePrices(r.filter(x => x.size === row.size), {row, area: row.area, province: row.province})})); };
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E4E]/;
const thaiLeft = html => text(String(html).replace(/<span lang="th" translate="no">[^<]*<\/span>/g, ' ').replace(/<p class="subtle" lang="th" translate="no">[^<]*<\/p>/g, ' ').replace(/\s(?:title|aria-label)="[^"]*"/g, m => (THAI.test(m) ? ` data-thai-attr="${m.replace(/"/g, '')}"` : ' '))).split(' ').filter(w => THAI.test(w));
const CLAIMS = /ราคาตลาด(?!และ|หรือ)|ยังว่าง|ยังขายอยู่|พร้อมโอน|ซื้อขายจริงที่|คุ้มค่า|น่าลงทุน|still for sale|still available|vacant plot|good value|market price of/i;
const big = [...new Set(rows.map(r => r.area))].map(id => [id, rows.filter(r => r.area === id).length]).sort((a, b) => b[1] - a[1]), busiest = big[0][0], smallest = big.at(-1)[0];
const samples = [rows.find(r => r.pinId === 'seller_map' && r.rail), rows.find(r => r.pinId === 'map_query'), rows.find(r => r.odd), rows.find(r => r.wah > 10000 && !r.odd), rows.find(r => r.wah < 100 && !r.odd)];

test('scope: every offer of the file is on the page, and the lists stand by price', () => {
  assert.equal(rows.length, k.offers);
  const list = [...rows].sort(listOrder); assert.ok(unitPriceOf(list[0]) >= unitPriceOf(list[1])); assert.equal(unitPriceOf(list.at(-1)), null, 'an offer outside the range stands last');
});

test('the first view: the median with the middle half and how many offers, small against large plots, how asks changed, the checks, the sites', () => {
  const html = overview({data, index}), t = text(html);
  for (const w of [Math.round(k.median).toLocaleString('en-US'), k.priced.toLocaleString('en-US'), 'ต่อตารางวา', 'ราคาตามขนาดแปลง', 'ผู้ขายขอเปลี่ยนไปอย่างไร', 'ก่อนวางมัดจำ', 'ประกาศมาจากเว็บไหน']) assert.ok(t.includes(w), w);
  assert.equal((html.match(/class="hint panel-foot provenance"/g) || []).length, 1, 'one line of source, date and boundary');
  for (const s of data.sources.filter(x => x.listed && x.url)) assert.ok(html.includes(s.url), `${s.name}: a way to the site`);
});

test('no view claims what an offer cannot say, and none prints a broken figure — in both languages', () => {
  for (const lang of ['th', 'en']) inLang(lang, d => {
    for (const [name, html] of [['overview', overview(d)], ['busiest', district(d, busiest)], ['smallest', district(d, smallest)], ...samples.map(r => [r.id, offer(d, r.id)])]) {
      const t = text(html);
      assert.doesNotMatch(t, /undefined|NaN|null|\[object/, `${lang} ${name}`); assert.doesNotMatch(t, CLAIMS, `${lang} ${name}`);
      if (lang === 'en') assert.deepEqual(thaiLeft(html).slice(0, 5), [], name);
    }
  });
});

test('an offer: the price it asks, its day, its site with the way back, and the circle said to be a size', () => {
  for (const r of samples) {
    const html = offer({data, index}, r.id), t = text(html);
    assert.ok(t.includes(r.unitAsk.toLocaleString('en-US')), r.id); assert.ok(t.includes(r.site), r.id); assert.match(t, /ลงประกาศ/);
    if (r.url) assert.ok(html.includes(r.url.replaceAll('&', '&amp;')), `${r.id}: the button to its own page`);
    assert.equal(/ไม่ใช่รูปแปลงและไม่ใช่แนวเขต/.test(t), isPlaced(r) && !r.odd, r.id);
    if (r.odd) assert.match(t, /ไม่นับในค่ากลาง/);
    if (!isPlaced(r)) assert.match(t, /จุดโดยประมาณ/);
    assert.ok(checklist.rows.every(c => t.includes(c.th)), 'the checks before a deposit');
  }
});

test('a district: its sizes beside the province and the country, one sentence with a range, its offers', () => {
  const html = district({data, index}, busiest), t = text(html);
  assert.match(html, /class="size-table/); assert.match(html, /data-like="/); assert.match(t, /ข้ออนุมาน/);
  assert.ok(listingList(rows.slice(0, 3)).includes('data-action="select-listing"'));
  assert.equal(sizeTable(sizeMixOf([])), sizeTable(sizeMixOf([])), 'an empty place breaks nothing');
});

test('how asks changed: a direction only when the range has one; the official index stands beside it and is never joined', () => {
  const say = place => text(changeSection(history, official, place));
  const told = Object.entries(history.areas).find(([c, a]) => c !== 'TH' && a.like?.high < 0)[0], open = Object.entries(history.areas).find(([c, a]) => c !== 'TH' && a.like && a.like.low < 0 && a.like.high > 0)[0];
  assert.match(say(told), /ขอต่ำกว่า/); assert.match(say(open), /ยังบอกทิศทางไม่ได้/);
  assert.match(say(''), /คนละชุด/);
  assert.ok(checklistSection(checklist).includes('https://'));
});

test('the search finds a road, a subdistrict and an offer by its number; what it finds is an address of the page', () => {
  const all = [...searchEntries({data, index})]; assert.ok(all.length > 2000);
  assert.deepEqual([...new Set(all.map(e => e.kind))].sort(), ['listing', 'road', 'sub']);
  for (const e of [all.find(x => x.kind === 'road'), all.find(x => x.kind === 'listing')]) assert.ok(searchAddress(e));
});

test('the questions a reader is offered name the place and ask for what the page does not know', () => {
  const a = contextActions({kind: 'area', area: {place: 'อำเภอบางละมุง', province: 'ชลบุรี'}});
  assert.deepEqual(a.map(x => x.id), ['ai', 'maps']); assert.ok(a.every(x => x.href.startsWith('https://www.google.com/') && decodeURIComponent(x.href).includes('บางละมุง')));
});

test('the page’s own words: a price a square wah that leads, no number of vacant plots, a circle that is no boundary', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8'), description = html.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.match(description, /ราคาที่ขอต่อตารางวา/); assert.match(description, /มีทางกลับไปหน้าประกาศ/); assert.match(description, /ขนาดใกล้กัน/);
  assert.match(html, /ไม่ใช่ราคาตลาดและไม่ใช่จำนวนที่ดินว่าง/); assert.match(html, /ไม่ใช่รูปแปลงและไม่ใช่แนวเขต/);
});
