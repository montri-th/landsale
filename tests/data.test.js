/**
 * What data/ promises (scripts/build-data.py): plots offered for sale, each with a price, a size and the seller's point.
 *   rows      one row per offer; the price per square wah is the price ÷ the size; what is outside the range is said and counted apart
 *   places    the district is of the province, and the point lies in it
 *   counts    every figure of `meta.counts` can be counted again from the rows
 *   rights    only the sites whose terms were read; a way back to the offer's page; nothing of the seller, no text of the offer
 *   beside    asking prices over time, the official index, the checks before a deposit
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, readJSON, load} from './helpers.js';

const raw = readJSON('data/listings.json'), {meta, sites, bands, pins, roads, stations, fields, rows} = raw, k = meta.counts;
const F = Object.fromEntries(fields.map((f, i) => [f, i])), of = (x, f) => x[F[f]], config = readJSON('scripts/dataset.json'), index = readJSON('data/area-index.json');
const median = v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const inside = ([x, y], ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };

test('one row per offer, in the order of the file’s fields; ids are the register’s', () => {
  assert.deepEqual(fields, ['id', 'province', 'district', 'sub', 'date', 'area', 'ask', 'per', 'site', 'key', 'pin', 'lat', 'lon', 'road', 'roadM', 'rail', 'railM', 'dupOf', 'odd']);
  assert.ok(rows.length > 4000 && rows.every(x => x.length === fields.length));
  assert.equal(new Set(rows.map(x => x[F.id])).size, rows.length);
  assert.ok(rows.every(x => of(x, 'id').startsWith(config.idPrefix)));
  assert.equal(rows.length, k.rows);
  for (let i = 1; i < rows.length; i++) assert.ok(of(rows[i - 1], 'date') >= of(rows[i], 'date'), 'the newest offer first');
});

test('the price per square wah is the price ÷ the size; what is outside the plausible range is marked, and only that', () => {
  const [a0, a1] = meta.range.area, [p0, p1] = meta.range.ask, [u0, u1] = meta.range.per;
  for (const x of rows) {
    const area = of(x, 'area'), ask = of(x, 'ask'), per = ask / area;
    assert.ok(Math.abs(per - of(x, 'per')) <= Math.max(1, per * 0.002), of(x, 'id'));
    assert.equal(Boolean(of(x, 'odd')), !(area >= a0 && area <= a1 && ask >= p0 && ask <= p1 && per >= u0 && per <= u1), of(x, 'id'));
  }
  assert.equal(rows.filter(x => of(x, 'odd')).length, k.odd);
});

test('the district belongs to the province, and the seller’s point lies in it (within 1 km of its simplified outline)', () => {
  const provinceOf = new Map(index.areas.id.map((id, i) => [id, index.areas.province[i]])), files = new Map();
  let out = 0;
  for (const x of rows) {
    const code = of(x, 'province'), d = of(x, 'district');
    assert.equal(provinceOf.get(d), code, of(x, 'id'));
    if (!files.has(code)) files.set(code, new Map(readJSON(`data/frames/${code}.json`).areas.features.map(f => [String(f.properties.id ?? f.id), f.geometry])));
    const g = files.get(code).get(d); assert.ok(g, `${code} ${d}`);
    const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates, at = [of(x, 'lon'), of(x, 'lat')], near = 0.01;
    if (![[0, 0], [near, 0], [-near, 0], [0, near], [0, -near]].some(([dx, dy]) => polygons.some(p => inside([at[0] + dx, at[1] + dy], p[0])))) out++;
  }
  assert.ok(out <= rows.length * 0.002, `${out} points outside their district`);
});

test('the figures of meta.counts are the rows, counted again', () => {
  const offers = rows.filter(x => !of(x, 'dupOf')), fair = offers.filter(x => !of(x, 'odd'));
  assert.deepEqual([offers.length, fair.length, rows.length - offers.length], [k.offers, k.priced, k.duplicates]);
  assert.equal(k.median, Math.round(median(fair.map(x => of(x, 'per')))));
  assert.deepEqual([new Set(offers.map(x => of(x, 'province'))).size, new Set(offers.map(x => of(x, 'district'))).size], [k.provinces, k.districts]);
  let from = 0;
  for (const b of bands) { const v = fair.filter(x => of(x, 'area') > from && (b.max === null || of(x, 'area') <= b.max)).map(x => of(x, 'per')); assert.deepEqual([v.length, Math.round(median(v))], [k.bands[b.id].n, k.bands[b.id].median], b.id); from = b.max; }
  const {y1, y2} = meta.ages, age = d => (d >= y1 ? 'y1' : d >= y2 ? 'y2' : 'y3'), ages = {y1: 0, y2: 0, y3: 0}; for (const x of offers) ages[age(of(x, 'date'))]++;
  assert.deepEqual(ages, k.ages);
  assert.deepEqual(Object.fromEntries(pins.map((p, i) => [p.id, offers.filter(x => of(x, 'pin') === i).length])), k.pins);
  assert.equal(k.sheetRows, k.rows + Object.values(k.left).reduce((a, b) => a + b, 0), 'every row of the sheet is on the page or left out for a reason');
  assert.deepEqual([rows.reduce((m, x) => (of(x, 'date') < m ? of(x, 'date') : m), '9'), rows[0][F.date]], meta.dates);
  assert.ok(meta.dates[1] <= meta.asOf, 'no offer of a day after the sheet was read');
});

test('rights: only the sites whose terms were read; every offer leads back to its own page; the sites left out are named with the reason', () => {
  assert.deepEqual(sites.map(s => s.name), config.sites.map(s => s.name));
  sites.forEach((s, i) => assert.equal(rows.filter(x => of(x, 'site') === i && !of(x, 'dupOf')).length, s.offers, s.name));
  for (const x of rows) {
    const s = sites[of(x, 'site')], key = of(x, 'key');
    if (/^\d+$/.test(key)) assert.ok(s.link.includes('{n}'), of(x, 'id')); else if (key) assert.ok(key.startsWith(s.url), of(x, 'id'));
  }
  assert.deepEqual(Object.fromEntries(meta.left.map(x => [x.id, x.rows])), k.left);
  assert.ok(meta.left.every(x => config.left[x.id] && x.name && x.nameEn && x.th && x.en && x.rows > 0));
  assert.ok(!sites.some(s => s.name === config.left.OOP.name), 'a site that asks programs to stay out is not used');
  assert.ok(meta.refer.length >= 10 && meta.refer.every(r => /^https:\/\//.test(r.url) && !sites.some(s => s.name === r.name)), 'a site that asks for permission is a link and nothing else');
});

test('nothing of the seller and no text of the offer is published', () => {
  const file = readFileSync(join(ROOT, 'data/listings.json'), 'utf8');
  for (const x of rows) for (const f of ['sub', 'dupOf']) assert.ok(String(of(x, f)).length < 60, `${of(x, 'id')} ${f}`);
  assert.doesNotMatch(file, /"0[689]\d[- ]?\d{3}[- ]?\d{4}"|[\w.]+@[\w-]+\.\w{2,}|line\.me|facebook\.com/i);
  // the address of a page may hold words of its own title: it is the way back to the page and is shown nowhere as text
  const withoutLinks = file.replace(/"https:[^"]*"/g, '""');
  assert.doesNotMatch(withoutLinks, /ติดต่อ|เจ้าของขายเอง|ด่วน|โทร\.|นายหน้า/, 'no wording of an offer');
  assert.ok(roads.every(r => r.length === 4 && ['trunk', 'primary', 'secondary'].includes(r[0])), 'the class, the name, the number and the English name of a road');
  assert.ok(stations.every(s => s.length === 3 && s[0] && s[1]));
  assert.ok(statSync(join(ROOT, 'data/listings.json')).size < 1.2e6, 'the whole register in about a megabyte');
});

test('roads and stations: a distance in metres to one that is in the file', () => {
  for (const x of rows) {
    assert.ok(roads[of(x, 'road')], of(x, 'id')); assert.ok(of(x, 'roadM') >= 0 && Number.isInteger(of(x, 'roadM')));
    if (of(x, 'rail') >= 0) { assert.ok(stations[of(x, 'rail')]); assert.ok(of(x, 'railM') <= 3000, 'a station farther than 3 km is not named'); } else assert.equal(of(x, 'railM'), null);
  }
});

test('asking prices over time: like against like with a range, given only from 300 offers in 5 districts; never a series of prices', () => {
  const h = readJSON('data/history.json'), {halves, target, base} = h.meta;
  assert.ok(halves.includes(target) && halves.includes(base) && base < target);
  assert.match(h.meta.notASeries, /not a history of prices/);
  for (const [code, a] of Object.entries(h.areas)) {
    assert.equal(a.medians.length, halves.length, code);
    assert.ok(a.medians.every(([n, v]) => (n === 0) === (v === null)), code);
    if (a.like) { assert.ok(a.like.n >= 300, code); assert.ok(a.like.low <= a.like.change && a.like.change <= a.like.high, code); }
  }
  assert.ok(h.areas.TH.like);
});

test('the official index and the checks before a deposit name their office, their page and the day', () => {
  const {index: i, appraisal} = readJSON('data/official.json'), checks = readJSON('data/checklist.json').rows;
  assert.ok(i.source && i.sourceEn && i.rows.length >= 20);
  for (const [q, v, change, on, url] of i.rows) { assert.match(q, /^25\d\dQ[1-4]$/); assert.ok(v > 0 && Number.isFinite(change)); assert.match(on, /^20\d\d-\d\d-\d\d$/); assert.match(url, /^https:\/\//); }
  assert.deepEqual(i.rows.map(r => r[0]), i.rows.map(r => r[0]).sort());
  assert.equal(appraisal.rows.length, 77);
  assert.ok(checks.length >= 3 && checks.every(c => c.th && c.en && c.source && /^https:\/\//.test(c.url) && /^20\d\d-/.test(c.checked)));
});

test('the page decodes every row: none is dropped for a place it does not know', () => {
  const {data} = load();
  assert.equal(data.dropped, 0); assert.equal(data.rows.length, rows.length);
  assert.ok(data.rows.every(r => r.url === '' || r.url.startsWith('https://')));
});
