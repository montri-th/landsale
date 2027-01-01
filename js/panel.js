/**
 * Reading panel views as HTML strings. Pure: no DOM access, no map.
 *
 * Every actionable element carries data-action (+ data-id / data-value); the app binds one delegated handler.
 * Actions: select-area · select-listing · select-province · filter-group · filter-size · set-metric · back ·
 * explore-top · clear-focus · open-charts · open-table · clear-filter · leave-area.
 *
 * First screen: what sellers ask per square wah — the median, the values the middle half lies between, from how many offers —
 * then the sizes, because a small plot asks more per square wah than a large one and the two are never set against each
 * other. No headline reads as a number of vacant plots or as a market price: the unit is an offer (“ประกาศ”) and every price is
 * what a seller asks. An offer names its site right under its price, with a button to the site's own page: the page refers its
 * readers there, it does not stand in for the site.
 *
 * Copy: short text in the words of people looking for a plot, with pictograms and small bars where a sentence would stand.
 * Exactness comes from the names themselves — “ราคาที่ขอ”, “ต่อตารางวา”, “จาก N ประกาศ” beside every median, “จุดที่ผู้ขายให้” for a
 * point nobody checked on the ground — and from one provenance line per view: dataset · source · date · boundary, then
 * “วิธีนับ” (DATA_METHOD.md, where the method and its limits live). A reading across places or years is an inference and is
 * labelled so. Nothing of a listing page's own prose, no photograph and no contact of any kind is ever on the page.
 *
 * The text is written in the page's language here (js/words.js `T`); place names come from the data's own English.
 */
import {DATASET} from './dataset.js';
import {productionLink, provinceName, hasPoint, isPlaced, bandOf, COMPARE_MIN_N, PRICE_FEW_N, evidenceText, capital as cap, fromListings, noUnitPrice, sizeText, metricSizeText, roadText, stationText, WAH_PER_RAI} from './model.js';
import {areaLabel, areaLabelTh, districtWord} from './areas.js';
import {cueMarkup} from './cues.js';
import {actionBar} from './ask.js';
import {priceAxis} from './chart-model.js';
import {T, EN, num, dec, plural, dateText, dateRangeText, shortBaht} from './words.js';

export {num};
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
/** Whole-number share; a non-zero part never prints as 0% ("<1%"). */
export const pct = (part, whole) => (!whole ? '—' : part && Math.round((part / whole) * 100) === 0 ? '<1%' : `${num(Math.round((part / whole) * 100))}%`);
/** A number and its unit never split across lines in running text. */
const nw = html => `<span class="nowrap">${html}</span>`;
const safeURL = value => { try { const u = new URL(value); return u.protocol === 'https:' && !/(^|\.)github(usercontent)?\.com$/.test(u.hostname) ? u.href : ''; } catch { return ''; } };
/** A decorative pictogram of the approved subset (js/navigation.js PICTOGRAM_CONTRACT); the text carries the meaning. */
const pic = (kind, cls = '') => `<i class="${cls ? `${cls} ` : ''}pictogram pic-${esc(kind)}" aria-hidden="true"></i>`;
/** A name that has no English in the data stays Thai on an English page, marked so (never sent to the dictionary). */
const thai = text => (EN() && /[\u0E01-\u0E3A\u0E40-\u0E4E]/.test(String(text)) ? `<span lang="th" translate="no">${esc(text)}</span>` : esc(text));
/** The method and its limits (one link at the end of every provenance line). */
export const METHOD_URL = 'DATA_METHOD.md';
/** A share is printed as a percentage only from this many rows; with fewer the finding reads in counts. */
export const SHARE_MIN_N = 30;

export function link(url, label, cls = 'source-link') {
  const u = safeURL(url);
  return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : '';
}

/* ---------- words of the dataset ---------- */

/** "13 ประกาศ" / "13 listings". */
export const listings = n => T(`${num(n)} ประกาศ`, `${num(n)} ${plural(n, 'listing', 'listings')}`);
const districts = (n, word = '') => T(`${num(n)} ${word || 'เขต/อำเภอ'}`, `${num(n)} ${plural(n, 'district', 'districts')}`);
const provincesText = n => T(`${num(n)} จังหวัด`, `${num(n)} ${plural(n, 'province', 'provinces')}`);
/** The unit of every count: an offer the research team collected (never a vacant plot, never the market). */
export const REGISTER_NOUN = () => T('ประกาศที่เก็บได้', 'listings collected');
const PER_UNIT = () => T(DATASET.perUnitTh, DATASET.perUnitEn);
/** A whole asking amount as text: "3,900,000 บาท". */
export const priceText = v => (Number.isFinite(v) && v > 0 ? `${num(Math.round(v))} ${T(DATASET.priceUnitTh, DATASET.priceUnitEn)}` : '');
/** A price per square wah as text: "12,500 บาท/ตร.ว.". */
export const unitPriceText = v => (Number.isFinite(v) && v > 0 ? `${num(Math.round(v))} ${PER_UNIT()}` : '');
/** What an offer asks, in one line: its price per square wah. */
export const amountText = r => unitPriceText(r.unitAsk);
/** The whole amount, short: “3.3 ล้านบาท” / “THB 3.3M”. */
export const wholeText = r => (r.ask < 1e6 ? T(`${num(r.ask)} บาท`, `THB ${num(r.ask)}`) : T(`${dec(Math.round(r.ask / 1e4) / 100)} ล้านบาท`, `THB ${dec(Math.round(r.ask / 1e4) / 100)}M`));
/** "6,000–42,500": the range of a selection's prices per unit; one value when all are equal. */
export const rangeText = s => (!s?.n ? '' : s.min === s.max ? num(Math.round(s.min)) : `${num(Math.round(s.min))}–${num(Math.round(s.max))}`);
const medianText = s => (s?.median != null ? num(Math.round(s.median)) : '');
/** "เขต" / "อำเภอ" / "เขต/อำเภอ" for a list of districts (Thai); the English word is “district”. */
export const words = areas => {
  const p = new Set(areas.map(a => a.province));
  return p.size === 1 ? (p.has('BKK') ? 'เขต' : 'อำเภอ') : 'เขต/อำเภอ';
};
const placeName = a => areaLabel(a);
const placeHTML = a => (a ? (EN() && !a.nameEn ? thai(areaLabelTh(a)) : esc(areaLabel(a))) : '');

/** Metric tile with a decorative pictogram; value may be a preformatted string. `detail` (numerator and denominator)
 *  is the tile's title and part of its accessible text. */
export function metricTile(value, label, kind = '', detail = '', sub = '') {
  const shown = typeof value === 'string' ? value : num(value);
  return `<div class="metric${kind ? ` metric-${kind}` : ''}"${detail ? ` title="${esc(detail)}"` : ''}>${pic(kind || 'plain', 'metric-symbol')}<strong class="data-number">${esc(shown)}</strong><span>${esc(label)}</span>${sub ? `<span class="metric-sub" aria-hidden="true">${esc(sub)}</span>` : ''}${detail ? `<span class="sr-only">${esc(detail)}</span>` : ''}</div>`;
}
export const heading = (kind, text, id = '') => `<h3${id ? ` id="${esc(id)}"` : ''}>${pic(kind)}${esc(text)}</h3>`;

/** The price tile of a selection: its median from one price per unit up, with how many listings stand behind it; '' when the data publishes none. */
function priceTile(s, ctx, place = '') {
  if (!s?.n) return metricTile('—', noUnitPrice(), 'price', T(`ไม่มี${DATASET.unitPriceTh}ในตัวกรองนี้`, `No ${DATASET.unitPriceEn} in this selection`));
  return metricTile(medianText(s), PER_UNIT(), 'price',
    T(`ค่ากลางของ${DATASET.unitPriceTh}${place ? ` ใน${place}` : ''} ${fromListings(s.n)} · ต่ำสุด–สูงสุด ${rangeText(s)}`, `Median ${DATASET.unitPriceEn}${place ? ` in ${place}` : ''} ${fromListings(s.n)} · lowest–highest ${rangeText(s)}`), fromListings(s.n));
}
/** The offers a median leaves out, said plainly. */
const oddLine = s => (s?.odd ? `<p class="hint">${esc(T(`${listings(s.odd)}ขอราคาหรือบอกขนาดผิดปกติ แสดงไว้แต่ไม่นับในค่ากลาง`, `${listings(s.odd)} with an implausible price or size: shown, in no median`))}</p>` : '');

/* ---------- a price against its surroundings (js/price-compare.js) ---------- */

/** What the price of an offer means beside plots of its own size, in one plain sentence. An inference: the block labels it so. */
export function readingText(x, ref, band) {
  const pct_ = num(Math.round(Math.abs(x.diff) * 100)), times = dec(Math.round(x.ratio * 10) / 10), far = x.ratio >= 2, k = num(x.within), n = num(x.of);
  const name = x.ref === 'country' ? T('ทั้งประเทศ', 'Thailand') : ref, size = band ? T(`แปลงขนาด ${band.th}`, `plots of ${band.en}`) : T('แปลงขนาดใกล้กัน', 'plots of a similar size');
  if (x.side === 'near') return T(`ขอใกล้เคียงค่ากลางของ${size}ใน${name} (${n} ประกาศ) ราคาไม่ใช่ข้อต่างหลัก ให้ดูทางเข้าและเอกสารสิทธิต่อ`, `Asks about the median for ${size} in ${name} (${n} listings). Price is not what sets it apart: look at the access and the title next.`);
  return x.side === 'higher'
    ? T(`${far ? `ขอราว ${times} เท่าของ` : `ขอสูงกว่า ${pct_}% เทียบ`}ค่ากลางของ${size}ใน${name} มี ${k} จาก ${n} ประกาศที่ขอเท่านี้หรือสูงกว่า ถามผู้ขายว่าได้อะไรเพิ่ม เช่น ติดถนนใหญ่หรือถมแล้ว`, `Asks ${far ? `about ${times} times` : `${pct_}% above`} the median for ${size} in ${name}; ${k} of ${n} listings ask as much or more. Ask what it adds, such as a main-road front or filled ground.`)
    : T(`ขอต่ำกว่า ${pct_}% เทียบค่ากลางของ${size}ใน${name} มี ${k} จาก ${n} ประกาศที่ขอเท่านี้หรือต่ำกว่า ตรวจทางเข้า ภาระผูกพัน และเอกสารสิทธิก่อนตัดสินใจ`, `Asks ${pct_}% below the median for ${size} in ${name}; ${k} of ${n} listings ask as little or less. Check access, encumbrances and the title first.`);
}

/**
 * The price block: the median, the lowest and highest and the number of listings of the place on view, of its province and of
 * the country, each with its range on one axis (equal steps are equal ratios, the axis of the chart), then what the difference
 * means — an inference, labelled — or nothing when there are too few prices to say it.
 */
export function compareBlock(c, {area = null, province = '', band = null, fillOf = null} = {}) {
  if (!c || c.levels.length < 2) return '';
  const base = c.levels[0].id, axis = priceAxis(c.min, c.max), at = v => Math.max(0, Math.min(100, axis.at(v))).toFixed(2);
  const names = {listing: T('ประกาศนี้', 'This listing'), area: base === 'area' ? T(`${districtWord(area?.province)}นี้`, 'This district') : placeName(area), province: provinceName(province), country: T('ทั้งประเทศ', 'Thailand')};
  const short = s => (s.min === s.max ? '' : `${shortBaht(s.min)}–${shortBaht(s.max)}`);
  const track = s => (s.n ? `<tr class="cmp-bar" aria-hidden="true"><td colspan="3"><span class="cmp-track">${s.n > 1 ? `<i class="cmp-range" style="left:${at(s.min)}%;width:${(at(s.max) - at(s.min)).toFixed(2)}%"></i>` : ''}${s.n >= 4 ? `<i class="cmp-half" style="left:${at(s.q1)}%;width:${(at(s.q3) - at(s.q1)).toFixed(2)}%"></i>` : ''}<i class="cmp-mid" style="left:${at(s.median)}%${fillOf ? `;background:${esc(fillOf(s.median))}` : ''}"></i></span></td></tr>` : '');
  const row = ({id, stats: s, same}, i) => `<tr class="cmp-row${i ? '' : ' is-here'}" data-level="${id}"><th scope="row">${id === 'area' && base !== 'area' ? placeHTML(area) : esc(names[id])}${id === 'listing' ? '' : ` <small>${esc(s.n ? T(`จาก ${num(s.n)}`, `from ${num(s.n)}`) : noUnitPrice())}</small>`}</th><td class="data-number">${s.n ? num(Math.round(s.median)) : '—'}</td><td class="data-number">${same ? `<small>${esc(T('ประกาศชุดเดียวกัน', 'the same listings'))}</small>` : id === 'listing' || !s.n ? '' : short(s) ? `<span title="${esc(rangeText(s))}">${esc(short(s))}</span>` : `<small>${esc(s.n > 1 ? T('เท่ากันทุกประกาศ', 'all equal') : T('ประกาศเดียว', 'one listing'))}</small>`}</td></tr>${same ? '' : track(s)}`;
  const reading = c.reading ? `<p class="cmp-reading" data-side="${c.reading.side}"><span class="evidence-tag">${esc(T('ข้ออนุมาน', 'Inference'))}</span> ${esc(readingText(c.reading, names[c.reading.ref], band))}</p>` : '';
  const lone = c.alone ? `<p class="hint cmp-alone">${esc(c.alone === 'province' ? T(`ใน${provinceName(province)}ยังไม่มีราคาอื่นให้เทียบ`, `No other price in ${provinceName(province)} to compare with yet`) : T(`ใน${districtWord(area?.province)}นี้ยังไม่มีราคาอื่นให้เทียบ`, 'No other price in this district to compare with yet'))}</p>` : '';
  return `<section class="price-compare" aria-label="${esc(T(`เทียบ${DATASET.unitPriceTh}`, `${cap(DATASET.unitPriceEn)}, compared`))}"><div class="section-heading">${heading('price', band ? T(`เทียบแปลงขนาด ${band.th}`, `Against plots of ${band.en}`) : T(`เทียบ${DATASET.unitPriceTh}`, `${cap(DATASET.unitPriceEn)}, compared`))}<span class="hint">${esc(PER_UNIT())}</span></div>
    <table title="${esc(T('แถบแสดงต่ำสุดถึงสูงสุด ช่วงหนาคือครึ่งกลางของประกาศ ระยะเท่ากันคือสัดส่วนเท่ากัน', 'Each bar runs from the lowest to the highest; the thick part holds the middle half of the listings; equal steps are equal ratios'))}"><thead><tr><th scope="col"><span class="sr-only">${esc(T('พื้นที่', 'Area'))}</span></th><th scope="col">${esc(T('ค่ากลาง', 'Median'))}</th><th scope="col">${esc(T('ต่ำสุด–สูงสุด', 'Lowest–highest'))}</th></tr></thead><tbody>${c.levels.map(row).join('')}</tbody></table>${lone}${reading}</section>`;
}

/* ---------- sizes: the same place, size by size ---------- */

/**
 * Offers and medians by size of plot, the place beside its province and the country (`refs`: [{name, sizes}], the same bands).
 * Each row is the filter that keeps that size. A dash = no offer of that size here; a median of fewer than PRICE_FEW_N offers is
 * printed quiet. The one table of the page that lets a small plot be read beside a small plot.
 */
export function sizeTable(sizes, refs = [], {here = '', fillOf = null} = {}) {
  if (!sizes.some(b => b.count)) return '';
  const cell = (s, cls = '') => `<td class="data-number${cls}${s.n && s.n < PRICE_FEW_N ? ' is-few' : ''}">${s.n ? num(Math.round(s.median)) : '—'}</td>`;
  const head = `<tr><th scope="col">${esc(T('ขนาดแปลง', 'Plot size'))}</th><th scope="col">${esc(here || T('ค่ากลาง', 'Median'))}</th>${refs.map(r => `<th scope="col">${esc(r.name)}</th>`).join('')}<th scope="col">${esc(T('ประกาศ', 'Listings'))}</th></tr>`;
  const rows = sizes.map((b, i) => `<tr${b.count ? '' : ' class="is-empty"'}><th scope="row">${b.count ? `<button type="button" class="link-button" data-action="filter-size" data-value="${esc(b.id)}" title="${esc(T(`ดูเฉพาะ ${b.label}`, `Show only ${b.label}`))}">${esc(b.label)}</button>` : esc(b.label)}</th>${b.price.n && fillOf ? `<td class="data-number${b.price.n < PRICE_FEW_N ? ' is-few' : ''}"><i class="price-swatch" style="background:${esc(fillOf(b.price.median))}" aria-hidden="true"></i>${num(Math.round(b.price.median))}</td>` : cell(b.price)}${refs.map(r => cell(r.sizes[i].price, ' is-ref')).join('')}<td class="data-number">${num(b.count)}</td></tr>`).join('');
  return `<div class="size-table"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}
/** How the offers of a place ask beside those of a wider place, size by size (js/price-compare.js#likeForLike). '' when too few. */
export function likeLine(x, ref) {
  if (!x) return '';
  const pct = v => Math.round((v - 1) * 100), p = pct(x.ratio), n = num(x.n), a = num(Math.abs(p));
  const more = x.lo > 1, less = x.hi < 1, near = Math.max(x.hi - 1, 1 - x.lo) < 0.15, times = more && x.ratio >= 2, one = v => dec(Math.round(v * 10) / 10);
  const range = v => (v < 0 ? `−${num(-v)}` : num(v)), between = times ? T(`${one(x.lo)}–${one(x.hi)} เท่า`, `${one(x.lo)}–${one(x.hi)} times`) : `${range(pct(x.lo))}${T(' ถึง ', ' to ')}${range(pct(x.hi))}%`;
  const tail = near ? T(`${n} ประกาศ`, `${n} listings`) : T(`ช่วงที่เป็นไปได้ ${between} · ${n} ประกาศ`, `likely range ${between} · ${n} listings`);
  const text = near ? T(`เทียบแปลงขนาดเดียวกัน ที่นี่ขอใกล้เคียง${ref} (${tail})`, `Size for size, listings here ask about the same as in ${ref} (${tail})`)
    : times ? T(`เทียบแปลงขนาดเดียวกัน ที่นี่ขอราว ${one(x.ratio)} เท่าของ${ref} (${tail})`, `Size for size, listings here ask about ${one(x.ratio)} times as much as in ${ref} (${tail})`)
    : more ? T(`เทียบแปลงขนาดเดียวกัน ที่นี่ขอสูงกว่า${ref}ราว ${a}% (${tail})`, `Size for size, listings here ask about ${a}% more than in ${ref} (${tail})`)
      : less ? T(`เทียบแปลงขนาดเดียวกัน ที่นี่ขอต่ำกว่า${ref}ราว ${a}% (${tail})`, `Size for size, listings here ask about ${a}% less than in ${ref} (${tail})`)
        : T(`เทียบแปลงขนาดเดียวกัน ยังบอกไม่ได้ว่าที่นี่ขอต่างจาก${ref} (${tail})`, `Size for size, listings here cannot be told apart from ${ref} yet (${tail})`);
  return `<p class="cmp-reading" data-like="${more || less ? p : 0}"><span class="evidence-tag">${esc(T('ข้ออนุมาน', 'Inference'))}</span> ${esc(text)}</p>`;
}
function sizeSection(sizes, refs, {here = '', like = null, ref = '', fillOf = null} = {}) {
  const table = sizeTable(sizes, refs, {here, fillOf});
  if (!table) return '';
  return `<section class="panel-section" data-section="sizes"><div class="section-heading">${heading('area', T('ราคาตามขนาดแปลง', 'Price by plot size'))}<span class="hint">${esc(T(`ค่ากลาง ${PER_UNIT()}`, `median, ${PER_UNIT()}`))}</span></div>${table}${likeLine(like, ref)}</section>`;
}

/* ---------- change: offers of different dates, size for size ---------- */

const HALF = h => { const [, y, k] = /^(\d{4})H([12])$/.exec(h) || [], first = k === '1'; return y ? T(`ครึ่ง${first ? 'แรก' : 'หลัง'}ปี ${Number(y) + 543}`, `the ${first ? 'first' : 'second'} half of ${y}`) : ''; };
const QUARTER = q => { const [, y, k] = /^(\d{4})Q([1-4])$/.exec(q) || []; return y ? T(`ไตรมาส ${k}/${y}`, `Q${k} ${Number(y) - 543}`) : ''; };
/**
 * What newer offers ask beside older ones, for plots of a similar size in the same district (data/history.json). A direction is
 * said only when the whole range lies on one side of zero; otherwise the page says it cannot be told. Beside it, never joined to
 * it, the price index of vacant land the Real Estate Information Center publishes for Bangkok and its vicinity (data/official.json).
 */
export function changeSection(history, official, place) {
  const h = history?.areas, m = history?.meta;
  if (!h?.TH?.like || !m) return '';
  const own = place && h[place]?.like ? place : '', x = h[own || 'TH'].like, name = own ? provinceName(own) : T('ทั้งประเทศ', 'Thailand');
  const none = place && !own ? `<p class="hint">${esc(T(`ประกาศใน${provinceName(place)}ยังน้อยเกินกว่าจะเทียบข้ามเวลา จึงแสดงของทั้งประเทศ`, `Too few listings in ${provinceName(place)} to compare over time; the figure is for the whole country`))}</p>` : '';
  const sure = x.low > 0 || x.high < 0, a = v => dec(Math.abs(v)), sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + dec(Math.abs(v)) + '%';
  const said = sure ? T(`ประกาศที่ลง${HALF(m.target)} ขอ${x.change < 0 ? 'ต่ำกว่า' : 'สูงกว่า'}ที่ลง${HALF(m.base)} ราว ${a(x.change)}%`, `Listings posted in ${HALF(m.target)} ask about ${a(x.change)}% ${x.change < 0 ? 'less' : 'more'} than those of ${HALF(m.base)}`)
    : T(`ยังบอกทิศทางไม่ได้: ประกาศที่ลง${HALF(m.target)} เทียบ${HALF(m.base)} อยู่ได้ตั้งแต่ ${sign(x.low)} ถึง ${sign(x.high)}`, `The direction cannot be told yet: ${HALF(m.target)} against ${HALF(m.base)} lies anywhere from ${sign(x.low)} to ${sign(x.high)}`);
  const how = T(`${name} · เทียบเฉพาะแปลงขนาดใกล้กันในอำเภอเดียวกัน ${num(x.n)} ประกาศ · ช่วงที่เป็นไปได้ ${sign(x.low)} ถึง ${sign(x.high)}`, `${name} · plots of a similar size in the same district only, ${num(x.n)} listings · possible range ${sign(x.low)} to ${sign(x.high)}`);
  const index = official?.index, last = index?.rows?.at(-1), near = !place || index?.provinces?.includes(place);
  const reic = last && near ? `<p class="fact-line">${pic('dataset', 'fact-icon')}<span>${esc(T(`ดัชนีราคาที่ดินเปล่า กรุงเทพฯ และปริมณฑล ${QUARTER(last[0])} อยู่ที่ ${dec(last[1])} ${last[2] < 0 ? 'ลดลง' : 'เพิ่มขึ้น'} ${dec(Math.abs(last[2]))}% จากปีก่อน`, `Vacant-land price index, Bangkok and vicinity, ${QUARTER(last[0])}: ${dec(last[1])}, ${last[2] < 0 ? 'down' : 'up'} ${dec(Math.abs(last[2]))}% in a year`))} · ${link(last[4], T('ศูนย์ข้อมูลอสังหาริมทรัพย์ (REIC)', 'Real Estate Information Center'), 'site-link')} · ${esc(T('คนละชุดกับประกาศ จึงไม่นำมาต่อกัน', 'another source, never joined to the listings'))}</span></p>` : '';
  return `<section class="panel-section" data-section="change"><div class="section-heading">${heading('date', T('ผู้ขายขอเปลี่ยนไปอย่างไร', 'How asking prices have moved'))}</div>
    <p class="cmp-reading"><span class="evidence-tag">${esc(T('ข้ออนุมาน', 'Inference'))}</span> <strong>${esc(said)}</strong></p><p class="hint">${esc(how)}</p>${none}${reic}</section>`;
}

/* ---------- the way in and the checks ---------- */

/** What stands near the seller's point: the nearest main road and railway station of the map, straight-line. */
function accessFacts(r) {
  const m = v => (v < 1000 ? T(`${num(v)} ม.`, `${num(v)} m`) : T(`${dec(Math.round(v / 100) / 10)} กม.`, `${dec(Math.round(v / 100) / 10)} km`));
  const near = v => (v < 15 ? T('ติดหรืออยู่บนแนวถนน', 'on or beside the road') : T(`ห่างราว ${m(v)}`, `about ${m(v)} away`));
  const road = r.road ? `<li>${pic('distance', 'fact-icon')}<span><strong>${thai(roadText(r.road))}</strong> ${esc(near(r.road.m))}</span></li>` : '';
  const rail = r.rail ? `<li>${pic('rail', 'fact-icon')}<span><strong>${thai(stationText(r.rail))}</strong> ${esc(T(`ห่างราว ${m(r.rail.m)}`, `about ${m(r.rail.m)} away`))}</span></li>` : '';
  if (!road && !rail) return '';
  return `<section class="panel-section" data-section="access"><div class="section-heading">${heading('maps', T('ถนนใหญ่และสถานีที่ใกล้ที่สุด', 'Nearest main road and station'))}<span class="hint">${esc(T('เส้นตรงจากจุดที่ผู้ขายให้', 'straight line from the seller’s point'))}</span></div>
    <ul class="access-list">${road}${rail}</ul><p class="hint">${esc(T('ใกล้ถนนไม่ได้แปลว่าแปลงมีทางออก ให้ดูเอกสารสิทธิและเดินดูทางเข้าจริง', 'Near a road does not mean the plot has a way out: read the title and walk the way in'))}</p></section>`;
}
/** What a buyer checks before paying a deposit, with the office that answers (data/checklist.json). */
export function checklistSection(checklist) {
  const rows = checklist?.rows || [];
  if (!rows.length) return '';
  const split = w => { const m = /^(.*?)\s*(https:\/\/\S+)(.*)$/.exec(w || ''); return m ? {text: `${m[1]}${m[3]}`.trim(), url: m[2]} : {text: w || '', url: ''}; };
  return `<section class="panel-section" data-section="checks"><div class="section-heading">${heading('dataset', T(`ก่อนวางมัดจำ ตรวจ ${num(rows.length)} ข้อ`, `${num(rows.length)} checks before a deposit`))}</div>
    <ol class="check-list">${rows.map(x => { const w = split(x.where), ask = w.url ? link(w.url, T('เปิดหน้าที่ตรวจ', 'Open the office’s page'), 'site-link') : ''; return `<li><strong>${esc(T(x.th, x.en))}</strong>${EN() ? '' : `<span>${esc(w.text)}</span>`}<span class="hint">${ask}${ask && x.url ? ' · ' : ''}${x.url ? link(x.url, T(`ที่มา: ${x.source}`, 'Source (in Thai)'), 'site-link') : ''}</span></li>`; }).join('')}</ol></section>`;
}

/** The label of a point: the seller's own, checked only for the district it lies in. */
export const UNVERIFIED = () => T('จุดที่ผู้ขายให้ ยังไม่ตรวจ', 'the seller’s point, not checked');
export const pointText = id => ({
  seller_map: T('หมุดบนแผนที่ในประกาศ', 'the pin on the map of the offer'), seller_shortlink: T('ลิงก์แผนที่ที่ผู้ขายให้ไว้', 'a map link the seller gave'),
  explicit_gps: T('พิกัดที่เขียนในประกาศ', 'coordinates written in the offer'), map_query: T('จุดจากลิงก์ค้นหาแผนที่ในประกาศ', 'a point from a map search link in the offer'),
}[id] || '');
/** What is known about using a row's site: its terms were read and hold no ban — never said as a permission it gave. */
export const rightText = (meta = {}) => (meta.rights?.readOn ? T(`อ่านเงื่อนไขของเว็บเมื่อ ${dateText(meta.rights.readOn)} ไม่พบข้อห้ามใช้ข้อมูลประกาศ`, `terms read on ${dateText(meta.rights.readOn)}: no ban on using listing data found`) : '');
export const siteShort = r => r.site;

/** “Teedin108, Thaihometown, Urban และอีก 5 เว็บ”: the three sites with most offers by name, then how many more. */
export function siteNames(sources = [], top = 3) {
  const sites = (sources || []).map(s => ({name: s.name, n: s.listed + s.review})).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
  if (!sites.length) return '';
  const rest = sites.length - top, names = sites.slice(0, top).map(s => s.name).join(', ');
  return rest > 0 ? T(`${names} และอีก ${num(rest)} เว็บ`, `${names} and ${num(rest)} more ${plural(rest, 'site', 'sites')}`) : names;
}

/* ---------- provenance ---------- */

/**
 * The area's context (js/trend-view.js): the readings composed for this place under one heading that names them the
 * area's context. Nothing when the context file has nothing for the place.
 */
export const trendSection = ctx => (ctx?.trend?.html
  ? `<section class="panel-section trend-section"><div class="section-heading">${heading('area', T('บริบทของพื้นที่', 'The area’s context'))}<span class="hint">${esc(ctx.trend.label || '')}</span></div>${ctx.trend.html}</section>`
  : '');
const trendOf = ctx => (ctx?.trend?.html ? ctx.trend.source : '');

/**
 * The provenance line every view that shows numbers ends with: dataset · source · date · boundary (each part in
 * `data-prov`, its word for screen readers), then the method link. The source of the area's context joins the source
 * part when the view shows it.
 */
export function provenance(ctx = {}, boundary = '', {trend = ''} = {}) {
  const meta = ctx.meta || {}, [from, to] = meta.dates || [];
  const sources = [siteNames(ctx.sources), trend].filter(Boolean), name = `CityMETER ${DATASET.nameEn}`;
  return `<p class="hint panel-foot provenance"><span class="prov-part" data-prov="dataset">${pic('dataset')}<span class="sr-only">${esc(T('ชุดข้อมูล ', 'Dataset '))}</span>${esc(name)}</span> <span class="prov-part" data-prov="source"><span class="sr-only">${esc(T('แหล่ง', 'Source: '))}</span>${esc(T('จาก ', 'from '))}${esc(sources.join(' · '))}</span><span class="prov-part" data-prov="date">${pic('date')}<span class="sr-only">${esc(T('วันที่ ', 'Date: '))}</span>${esc(T('อ่าน ', 'read '))}${esc(dateText(meta.asOf))}${from ? esc(T(` · ลงประกาศ ${dateRangeText(from, to)}`, ` · listed ${dateRangeText(from, to)}`)) : ''}</span><span class="prov-part" data-prov="boundary">${pic('area')}<span class="sr-only">${esc(T('ขอบเขต ', 'Boundary '))}</span>${boundary}</span><span class="prov-part prov-method"><a href="${METHOD_URL}" target="_blank" rel="noopener">${esc(T('วิธีนับ', 'How it is counted'))}</a></span></p>`;
}

/* ---------- shared fragments ---------- */

const bar = (n, max) => Math.max(3, Math.round((n / max) * 100));
/** Bars per age of the offer in the group's series colour + shape cue; value = offers. Each is a filter. */
function groupBars(byGroup) {
  const list = byGroup.filter(g => g.count > 0).sort((a, b) => b.count - a.count || a.index - b.index);
  if (!list.length) return `<p class="hint">${esc(T('ไม่มีประกาศ', 'No listings'))}</p>`;
  const max = Math.max(1, ...list.map(g => g.count));
  return `<ul class="mix-list" aria-label="${esc(T('ลงประกาศมานานแค่ไหน (ประกาศ)', 'How long ago they were listed (listings)'))}">${list.map(g => `
    <li><button type="button" class="mix-row" data-action="filter-group" data-value="${esc(g.id)}" title="${esc(T(`ดูเฉพาะ${g.label}`, `Show only: ${g.label}`))}"><span class="mix-label">${cueMarkup(g.series)}${esc(g.label)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill category-${g.series}" style="width:${bar(g.count, max)}%"></span></span>
      <span class="mix-value data-number">${num(g.count)}</span></button></li>`).join('')}</ul>`;
}

/** Plain bars (label · track · number) for sources, publication tiers and review reasons. */
function plainBars(items, label) {
  const shown = items.filter(x => x.count > 0);
  if (!shown.length) return '';
  const max = Math.max(1, ...shown.map(x => x.count));
  return `<ul class="mix-list" aria-label="${esc(label)}">${shown.map(x => {
    const u = x.url ? safeURL(x.url) : '', name = x.keep ? thai(x.label) : esc(x.label);
    const inner = `<span class="mix-label">${u ? `<a class="site-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${bar(x.count, max)}%"></span></span>
      <span class="mix-value data-number">${num(x.count)}</span>`;
    return x.action ? `<li><button type="button" class="mix-row" data-action="${esc(x.action)}" data-value="${esc(x.value)}" title="${esc(x.title || '')}">${inner}</button></li>` : `<li${x.title ? ` title="${esc(x.title)}"` : ''}>${inner}</li>`;
  }).join('')}</ul>`;
}

/**
 * Where the offers were seen: every site by name, with a way to its front page. Below, the sites this page uses nothing of
 * (meta.refer: their terms ask for permission first, or forbid collecting) — a way there, nothing more.
 */
function sourcesSection(s, ctx = {}) {
  const home = new Map((ctx.sources || []).map(x => [x.name, x.url || '']));
  const bars = plainBars(s.portals.map(p => ({label: p.name, keep: true, count: p.count, url: home.get(p.name)})), T('ประกาศมาจากเว็บไหน (ประกาศ)', 'Where the listings are from (listings)'));
  if (!bars) return '';
  const said = rightText(ctx.meta);
  return `<section class="panel-section" data-section="sources"><div class="section-heading">${heading('dataset', T('ประกาศมาจากเว็บไหน', 'Where the listings are from'))}<span class="hint">${esc(T('ประกาศ', 'listings'))}</span></div>${bars}<p class="hint">${esc(T('รูป รายละเอียด และผู้ติดต่ออยู่ที่เว็บต้นทาง', 'Photographs, details and contacts are on the source sites'))}${said ? ` · ${esc(said)}` : ''}</p>${referLine(ctx)}</section>`;
}
/** The sites the page only sends its readers to. '' when the data names none. */
export function referLine(ctx = {}) {
  const sites = (ctx.meta?.refer || []).map(x => ({name: T(x.name, x.nameEn || x.name), url: safeURL(x.url)})).filter(x => x.url);
  if (!sites.length) return '';
  return `<p class="hint refer-line">${esc(T('เว็บเหล่านี้ก็มีประกาศ หน้านี้ไม่ได้นำมาแสดง เปิดดูที่เว็บได้โดยตรง', 'These sites carry listings too; none of theirs is shown here. Open them directly'))}: ${sites.map(x => `<a class="site-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${thai(x.name)}</a>`).join(' · ')}</p>`;
}

/** The line under an offer in a list: its size · the day it was listed · site · where. */
function rowMeta(r, {showArea = false, index = null} = {}) {
  const area = showArea && index && r.area ? index.byId.get(r.area) : null;
  return [wholeText(r), evidenceText(r), siteShort(r), area ? placeName(area) : ''].filter(Boolean).join(' · ');
}
/** The amount line of an offer: its price per square wah. */
export const amountHTML = r => `<strong class="row-price"><span class="data-number">${num(r.unitAsk)}</span> ${esc(PER_UNIT())}</strong>`;
/** An offer's words as HTML. */
export const nameHTML = r => esc(r.name);

/**
 * Offers: the cue (shape = how long ago it was listed, colour = price), what it asks, its size, then the meta line. `fill(row)`: the colour its
 * price has on the map. A duplicate stands under the row it repeats, marked so.
 */
export function listingList(rows, opts = {}) {
  return `<ul class="outlet-list">${rows.map(r => `<li${r.dupOf ? ' class="is-duplicate"' : ''}><button type="button" class="brand-row" data-action="select-listing" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: 'row-cue', fill: opts.fill?.(r) || ''})}<span class="row-text">${amountHTML(r)}<span class="row-name">${r.dupOf ? `${esc(T('↳ ซ้ำ · ', '↳ Duplicate · '))}` : ''}${nameHTML(r)}</span><span class="row-meta">${esc(rowMeta(r, opts))}</span></span></button></li>`).join('')}</ul>`;
}
const moreButton = count => `<p class="list-more"><button type="button" class="link-button" data-action="open-table">${esc(T(`ดูทั้งหมด ${listings(count)}`, `See all ${listings(count)}`))}</button></p>`;

/** Districts ranked by the measure, bars in the map's 41-sample ramp colour (classOf). */
function areaRanking(list, classOf, unit, {title, note = '', limit = 10, showProvince = false, id = 'rank-title'} = {}) {
  const price = unit.id === 'price';
  // On the price measure an area enters the ranking from PRICE_FEW_N offers: one odd plot never leads it.
  const top = list.filter(a => (price ? a.value != null && a.priceN >= PRICE_FEW_N : a.value > 0)).slice(0, limit);
  if (!top.length) return '';
  const max = Math.max(1, ...top.map(a => a.value));
  const shown = a => num(Math.round(a.value));
  return `<section class="panel-section" aria-labelledby="${esc(id)}">
    <div class="section-heading">${heading(price ? 'price' : 'area', title, id)}<span class="hint">${esc(note)}</span></div>
    <ol class="rank-list">${top.map((a, i) => {
      const other = price ? [a.priceN > 1 ? rangeText({n: a.priceN, min: a.priceMin, max: a.priceMax}) : '', fromListings(a.priceN)].filter(Boolean).join(' · ') : a.priceN ? `${T('ค่ากลาง', 'median')} ${unitPriceText(a.priceMedian)} (${fromListings(a.priceN)})` : '';
      const where = [showProvince ? provinceName(a.province) : '', price ? '' : listings(a.value), other].filter(Boolean).join(' · ');
      return `<li><button type="button" class="rank-row" data-action="select-area" data-id="${esc(a.id)}" aria-label="${esc(T(`อันดับ ${i + 1}`, `Rank ${i + 1}`))} · ${esc(placeName(a))} · ${esc(where)}">
        <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
        <span class="rank-name">${placeHTML(a)}<small>${esc(where)}</small></span>
        <span class="rank-track" aria-hidden="true"><span class="rank-fill" style="width:${bar(a.value, max)}%;background:${esc(classOf(a))}"></span></span>
        <span class="rank-value data-number" aria-hidden="true">${esc(shown(a))}</span></button></li>`;
    }).join('')}</ol>
  </section>`;
}

/* ---------- Overview ---------- */

const areaButton = a => `<button type="button" class="link-button" data-action="select-area" data-id="${esc(a.id)}">${placeHTML(a)}</button>`;

/** Where the rows outside the focus are: “อีก 4 ประกาศอยู่ใน 4 อำเภอ ของ 4 จังหวัด”. */
function restLine(rest) {
  if (!rest?.rows) return '';
  const placed = rest.rows - rest.unplaced;
  const parts = [];
  if (placed) parts.push(T(`อีก ${listings(placed)}อยู่ใน ${districts(rest.areas)} ของ ${provincesText(rest.provinces)}`, `The other ${listings(placed)} ${plural(placed, 'is', 'are')} in ${districts(rest.areas)} of ${provincesText(rest.provinces)}`));
  if (rest.unplaced) parts.push(T(`${listings(rest.unplaced)}ระบุแค่จังหวัด`, `${listings(rest.unplaced)} ${plural(rest.unplaced, 'names', 'name')} a province only`));
  return `<p class="aha-secondary">${pic('area')}${esc(parts.join(' · '))}</p>`;
}

/** The district(s) with the most listings outside the leading province — every district tied at that value. */
function outsideLine(insight, unit, province) {
  const o = insight.outside;
  if (!o || province || o.value < 2) return '';
  const tied = o.tied || [o], home = provinceName(insight.home), shown = tied.slice(0, 3), rest = tied.length - shown.length;
  const linkTo = a => `${areaButton(a)} ${esc(provinceName(a.province))}`;
  return `<p class="aha-secondary">${pic('rank')}${esc(T(`มากที่สุดนอก${home}`, `Most outside ${home}`))}: ${shown.map(linkTo).join(' · ')}${rest ? ` +${num(rest)}` : ''} · ${nw(`<strong class="data-number">${num(o.value)}</strong> ${esc(unit.one)}`)}</p>`;
}

const ahaOpen = (cls, eyebrow) => `<section class="aha${cls}" aria-label="${esc(T('ข้อค้นพบ', 'Finding'))}"><p class="eyebrow">${esc(eyebrow)}</p>`;
const chartsButton = (cls = 'btn quiet') => `<button type="button" data-action="open-charts" class="${cls}">${esc(T('เปรียบเทียบพื้นที่', 'Compare areas'))}</button>`;
const tableButton = (cls = 'btn') => `<button type="button" data-action="open-table" class="${cls}">${esc(T('ดูรายชื่อ', 'See the list'))}</button>`;
function focusToggle(focusMode, count, areas) {
  return focusMode === 'auto'
    ? `<button type="button" data-action="clear-focus" class="btn">${esc(T('ดูทุกพื้นที่', 'All areas'))}</button>`
    : `<button type="button" data-action="explore-top" class="btn primary">${esc(T(`โฟกัส ${num(count)} ${words(areas)}นี้`, `Focus on ${plural(count, 'this district', `these ${num(count)} districts`)}`))}</button>`;
}

const areaOfInsight = (a, level) => (level === 'province' ? `<button type="button" class="link-button" data-action="select-province" data-id="${esc(a.id)}">${esc(provinceName(a.id))}</button>` : areaButton(a));

/**
 * The price Aha: the median asking price per square wah of the whole selection, the values the middle half lies between, how
 * many offers and places stand behind it; what a small plot and a large one ask (without a size filter); the lowest and the
 * highest area when two or more hold COMPARE_MIN_N prices. Every value is computed from the selection.
 */
function priceAha(insight, province, ctx, sizes = []) {
  const s = insight.stats, band = bandOf(ctx.size), eyebrow = `${T('ข้อค้นพบ', 'Finding')} · ${T(DATASET.priceTh, cap(DATASET.priceEn))}${province ? ` · ${provinceName(province)}` : ''}${band ? ` · ${T(band.th, band.en)}` : ''}`;
  if (!s.n) {
    return `${ahaOpen('', eyebrow)}<h2><span class="aha-headline">${esc(cap(noUnitPrice()))}</span></h2>
      <div class="aha-actions"><button type="button" data-action="set-metric" data-value="count" class="btn">${esc(T('ดูจำนวนประกาศ', 'Show the number of listings'))}</button>${tableButton()}</div></section>`;
  }
  const places = insight.level === 'province' ? T(`ใน ${provincesText(insight.pricedProvinces)}`, `in ${provincesText(insight.pricedProvinces)}`)
    : insight.pricedDistricts ? T(`ใน ${districts(insight.pricedDistricts, province ? districtWord(province) : '')}`, `in ${districts(insight.pricedDistricts)}`) : '';
  const spread = s.n >= 4 ? `${esc(T('ครึ่งหนึ่งอยู่ระหว่าง', 'Half lie between'))} ${nw(`<strong class="data-number">${num(Math.round(s.q1))}–${num(Math.round(s.q3))}</strong>`)} · `
    : s.n > 1 ? `${esc(T('ต่ำสุด–สูงสุด', 'Lowest–highest'))} ${nw(`<strong class="data-number">${rangeText(s)}</strong>`)} · ` : '';
  // A small plot against a large one: only while no size is chosen, and only between bands that hold enough offers.
  const able = band ? [] : sizes.filter(b => b.price.n >= PRICE_FEW_N), a = able[0], z = able.at(-1);
  const bySize = able.length > 1 ? `<p class="aha-secondary">${pic('area')}${esc(T('ต่อตารางวา', 'Per square wah'))}: ${esc(a.label)} ${nw(`<strong class="data-number">${num(Math.round(a.price.median))}</strong>`)} · ${esc(z.label)} ${nw(`<strong class="data-number">${num(Math.round(z.price.median))}</strong>`)} ${esc(T('จึงเทียบกันเฉพาะแปลงขนาดใกล้กัน', 'so compare plots of a similar size only'))}</p>` : '';
  const x = insight.extremes, one = v => `${areaOfInsight(v, insight.level)} ${nw(`<strong class="data-number">${num(Math.round(v.priceMedian))}</strong> <small>${esc(fromListings(v.priceN))}</small>`)}`;
  const where = insight.level === 'province' ? T('จังหวัด', 'provinces') : T(province ? districtWord(province) : 'เขต/อำเภอ', 'districts'), tie = t => (t ? esc(T(' (ร่วม)', ' (tied)')) : '');
  const ends = x ? `<p class="aha-secondary">${pic('rank')}${esc(T(`เทียบ ${num(x.of)} ${where}ที่มีราคา ${num(COMPARE_MIN_N)} ประกาศขึ้นไป`, `Of the ${num(x.of)} ${where} with ${num(COMPARE_MIN_N)} or more priced listings`))} · ${esc(T('ค่ากลางต่ำสุด', 'lowest median'))}: ${one(x.low)}${tie(x.lowTied)} · ${esc(T('สูงสุด', 'highest'))}: ${one(x.high)}${tie(x.highTied)}</p>` : '';
  return `${ahaOpen('', eyebrow)}
      <h2><span class="aha-number data-number">${esc(medianText(s))}</span><span class="aha-headline">${esc(PER_UNIT())} · ${esc(T('ค่ากลาง', 'median'))}</span></h2>
      <p class="aha-copy">${spread}${nw(esc(`${fromListings(s.n)}${places ? T('', ' ') : ''}${places}`))}</p>
      ${bySize}${ends}
      <div class="aha-actions">${chartsButton('btn primary')}${tableButton()}</div></section>`;
}

/**
 * focusMode: 'auto' (default top districts) · 'explicit' (user-chosen) · 'none' (every district).
 * The count finding always states its numerator and denominator; it reads as a percentage only from SHARE_MIN_N rows.
 */
export function renderOverview({insight, summary, overview, focusMode = 'auto', classOf = () => 'var(--scale-count-3)', provinces = [], unknownProvince = 0,
  province = '', ctx = {}}) {
  const unit = ctx.unit, price = unit.id === 'price';
  const count = insight.areas.length, w = words(insight.areas);
  const names = insight.areas.map(areaButton).join(' · ');
  const home = provinceName(insight.home);
  const noun = REGISTER_NOUN();
  const finding = T('ข้อค้นพบ', 'Finding');
  const register = T('ภาพรวม', 'Overview');
  let aha;
  if (!summary.count && focusMode !== 'explicit') {
    aha = `${ahaOpen('', finding)}<h2>${esc(T('ไม่พบประกาศตามตัวกรองนี้', 'No listing matches these filters'))}</h2>
      <div class="aha-actions"><button type="button" data-action="clear-filter" data-id="all" class="btn">${esc(T('ล้างตัวกรอง', 'Clear filters'))}</button></div></section>`;
  } else if (focusMode === 'explicit') {
    const figure = price && summary.priceN ? `${nw(`${esc(T('ค่ากลาง', 'Median'))} <strong class="data-number">${medianText(summary.price)}</strong> ${esc(PER_UNIT())}`)} · ${nw(esc(fromListings(summary.priceN)))} · ` : '';
    aha = `${ahaOpen(' is-focused', T(`โฟกัส ${num(count)} ${w}`, `Focus: ${districts(count)}`))}
      <h2>${insight.areas.map(placeHTML).join(' · ')}</h2>
      <p class="aha-copy">${figure}${nw(`<strong class="data-number">${num(insight.count)}</strong> ${esc(T('ประกาศ', plural(insight.count, 'listing', 'listings')))}`)}</p>
      <div class="aha-actions"><button type="button" data-action="clear-focus" class="btn">${esc(T('ดูทุกพื้นที่', 'All areas'))}</button>${chartsButton()}</div></section>`;
  } else if (price) {
    aha = priceAha(insight, province, ctx, overview.sizes);
  } else if (!count && insight.provinceSpread) {
    // No single province leads: say how the rows are spread, numerator and denominator in words.
    const sp = insight.provinceSpread;
    aha = `${ahaOpen('', register)}
      <h2><span class="aha-number data-number">${num(insight.total)}</span><span class="aha-headline">${esc(T(`${noun} อยู่ใน ${provincesText(sp.provinces)}`, `${noun} in ${provincesText(sp.provinces)}`))}</span></h2>
      <p class="aha-copy">${esc(T(`ไม่มีจังหวัดใดนำ: มากที่สุดจังหวัดละ ${listings(sp.value)} (${provincesText(sp.tied.length)}เท่ากัน)`, `No province leads: at most ${listings(sp.value)} each (${provincesText(sp.tied.length)} tied)`))}</p>
      <div class="aha-actions">${tableButton()}${chartsButton()}</div></section>`;
  } else if (!count && insight.spread) {
    const sp = insight.spread;
    aha = `${ahaOpen('', finding)}
      <h2><span class="aha-number data-number">${num(sp.areas)}</span><span class="aha-headline">${esc(T(`${districtWord(insight.home)}ใน${home} มี${noun}เท่ากัน ${districtWord(insight.home)}ละ ${listings(sp.value)}`, `${plural(sp.areas, 'district', 'districts')} in ${home} hold the same number of ${noun}: ${listings(sp.value)} each`))}</span></h2>
      ${restLine(insight.rest)}${outsideLine(insight, unit, province)}
      <div class="aha-actions">${chartsButton()}</div></section>`;
  } else if (!count) {
    aha = `${ahaOpen('', finding)}<h2><span class="aha-number data-number">${num(summary.count)}</span><span class="aha-headline">${esc(T(`${noun} · รู้แค่จังหวัด`, `${noun} · only the province is known`))}</span></h2>
      <div class="aha-actions">${tableButton()}</div></section>`;
  } else {
    const where = count === 1 ? placeHTML(insight.areas[0]) : nw(esc(T(`${num(count)} ${w}นี้`, `these ${num(count)} districts`)));
    const total = insight.total;
    aha = `${ahaOpen(focusMode === 'auto' ? ' is-auto' : '', register)}
      <h2><span class="aha-number data-number">${num(total)}</span><span class="aha-headline">${esc(noun)}</span></h2>
      <p class="aha-copy">${nw(`<strong class="data-number">${num(insight.value)}</strong> ${esc(T(`จาก ${num(total)}`, `of ${num(total)}`))}`)} ${esc(T('อยู่ใน', `${plural(insight.value, 'is', 'are')} in`))} ${where}${count === 1 ? `${T(' ', ', ')}${esc(home)}` : `<br>${names}`}</p>
      ${restLine(insight.rest)}${outsideLine(insight, unit, province)}
      <div class="aha-actions">${focusToggle(focusMode, count, insight.areas)}${chartsButton()}</div></section>`;
  }
  const narrowed = focusMode !== 'none' && count > 0 && summary.count !== overview.count;
  const metrics = `<section class="metrics" aria-label="${esc(narrowed ? T('ตัวเลขของพื้นที่ที่โฟกัส', 'Figures of the focused area') : T('ตัวเลขรวมของข้อมูลที่เลือก', 'Totals of the selection'))}">
    ${metricTile(summary.count, T(`ประกาศ${narrowed ? ' ในโฟกัส' : ''}`, `${plural(summary.count, 'listing', 'listings')}${narrowed ? ' in focus' : ''}`), 'relief', ctx.countNote || '')}
    ${price ? metricTile(overview.mix.byGroup[0]?.count || 0, overview.mix.byGroup[0]?.short || '', 'date', overview.mix.byGroup[0]?.label || '') : priceTile(summary.price, ctx)}
    ${metricTile(summary.areas, T(narrowed ? w : 'เขต/อำเภอ', plural(summary.areas, 'district', 'districts')), 'area')}
    ${summary.provinces === 1 && ctx.countrySizes ? metricTile(pct(summary.count, ctx.countrySizes.reduce((n, b) => n + b.count, 0)), T('ของประกาศทั้งประเทศ', 'of the listings in Thailand'), 'province') : metricTile(summary.provinces, T('จังหวัด', plural(summary.provinces, 'province', 'provinces')), 'province')}
  </section>`;
  const scopeText = province ? provinceName(province) : T('ประเทศไทย', 'Thailand');
  const provinceValue = p => (price ? (p.value == null ? '—' : num(Math.round(p.value))) : num(p.value));
  const provinceSub = p => (!price ? unit.one : p.value == null ? `${noUnitPrice()} · ${listings(p.count)}` : [p.priceN > 1 ? rangeText({n: p.priceN, min: p.priceMin, max: p.priceMax}) : '', fromListings(p.priceN)].filter(Boolean).join(' · '));
  const provinceRows = p => `<li><button type="button" class="province-row" data-action="select-province" data-id="${esc(p.code)}" aria-label="${esc(provinceName(p.code))} · ${esc(p.value == null ? '' : `${provinceValue(p)} ${unit.one} · `)}${esc(provinceSub(p))}"><i class="province-swatch${p.fill ? '' : ' legend-nodata'}"${p.fill ? ` style="background:${esc(p.fill)}"` : ''} aria-hidden="true"></i><span class="province-name">${esc(provinceName(p.code))}${price ? `<small>${esc(provinceSub(p))}</small>` : ''}</span><span class="province-count data-number">${esc(provinceValue(p))}${price ? '' : `<small>${esc(unit.one)}</small>`}</span></button></li>`;
  const shown = provinces.slice(0, 8), more = provinces.slice(8);
  const unknown = unknownProvince ? `<p class="hint">${esc(T(`ไม่ระบุจังหวัด ${listings(unknownProvince)}`, `Province not stated: ${listings(unknownProvince)}`))}</p>` : '';
  const provinceList = provinces.length > 1 ? `<section class="panel-section" aria-labelledby="province-title">
    <div class="section-heading">${heading('province', price ? T(`${DATASET.unitPriceTh} รายจังหวัด`, `${cap(DATASET.unitPriceEn)}, by province`) : T(`จังหวัดที่มี${DATASET.nounTh}`, `Provinces with ${DATASET.nounEnPlural}`), 'province-title')}<span class="hint">${esc(price ? T(`ค่ากลาง ${PER_UNIT()}`, `median, ${PER_UNIT()}`) : provincesText(provinces.length))}</span></div>
    <ul class="province-list">${shown.map(provinceRows).join('')}</ul>
    ${more.length ? `<details class="more-provinces"><summary>${esc(T(`อีก ${provincesText(more.length)}`, `${provincesText(more.length)} more`))}</summary><ul class="province-list">${more.map(provinceRows).join('')}</ul></details>` : ''}
    ${unknown}</section>` : '';
  const rw = province ? districtWord(province) : T('เขต/อำเภอ', 'district');
  const measuredCount = overview.ranking.filter(a => (price ? a.value != null : a.value > 0)).length;
  const ranking = areaRanking(overview.ranking, classOf, unit, {
    title: price ? T(`${DATASET.unitPriceTh} ราย${rw}`, `${cap(DATASET.unitPriceEn)}, by district`) : T(`${rw}ที่มี${DATASET.nounTh}`, `Districts with ${DATASET.nounEnPlural}`),
    note: price ? T(`ค่ากลาง ${PER_UNIT()}`, `median, ${PER_UNIT()}`) : districts(measuredCount, province ? rw : ''), showProvince: !province});
  const unpriced = price ? overview.ranking.filter(a => a.value == null && a.count > 0) : [];
  const unpricedLine = unpriced.length ? `<p class="hint unpriced-areas">${esc(cap(noUnitPrice()))}: ${unpriced.map(a => `${areaButton(a)} ${nw(esc(listings(a.count)))}`).join(' · ')}</p>` : '';
  const ages = overview.count ? `<section class="panel-section" data-section="ages"><div class="section-heading">${heading('date', T('ลงประกาศมานานแค่ไหน', 'How long ago they were listed'))}<span class="hint">${esc(T('ประกาศ', 'listings'))}</span></div>${groupBars(overview.mix.byGroup)}<p class="hint">${esc(T('ประกาศเก่าที่ยังเปิดอยู่ อาจขายไปแล้ว หรือขอราคาที่ยังไม่มีใครรับ โทรถามก่อนเสมอ', 'An old listing that is still open may be sold already, or ask a price nobody has taken: call before you count on it'))}</p></section>` : '';
  const sources = overview.count ? sourcesSection(overview.sources, ctx) : '';
  // By size, a province beside the country.
  const sizes = sizeSection(overview.sizes, province ? [{name: T('ทั้งประเทศ', 'Thailand'), sizes: ctx.countrySizes}] : [], {here: province ? provinceName(province) : '', like: province ? ctx.like?.country : null, ref: T('ทั้งประเทศ', 'the whole country'), fillOf: ctx.fillOf});
  return `${aha}${metrics}${sizes}${oddLine(summary.price)}${changeSection(ctx.history, ctx.official, province)}${provinceList}${ranking}${unpricedLine}${ages}${checklistSection(ctx.checklist)}${sources}${trendSection(ctx)}${actionBar({kind: 'overview', province: province ? provinceName(province) : ''})}${provenance(ctx, esc(scopeText), {trend: trendOf(ctx)})}`;
}

/* ---------- Empty selections (EVID-05) ---------- */

/**
 * measured_zero: the cohort has rows in the district and the other filters leave them out — a 0 of this selection,
 * offered with where the same filters match. out_of_scope: the cohort has no row there; the register was collected
 * town by town, so that is not a zero and the page says so.
 */
function selectionNote(p, placeHtml, ctx) {
  if (p.coverageState === 'measured_zero') {
    const elsewhere = p.scopeCount > 0
      ? `<span>${esc(T('พบในพื้นที่อื่น', 'Found in other areas:'))} <strong class="data-number">${num(p.scopeCount)}</strong> ${esc(T('ประกาศ', plural(p.scopeCount, 'listing', 'listings')))}</span><button type="button" class="btn quiet" data-action="leave-area">${esc(T('ดูพื้นที่ที่พบ', 'View the areas found'))}</button>`
      : '';
    return `<div class="empty-note" role="note"><strong>${esc(T('ไม่พบประกาศตามตัวกรองนี้ใน', 'No listing matches these filters in '))}${placeHtml}</strong>${elsewhere}</div>`;
  }
  if (p.coverageState === 'out_of_scope') {
    return `<div class="empty-note" role="note"><strong>${esc(T('ชุดข้อมูลยังไม่มีประกาศใน', 'The dataset holds no listing in '))}${placeHtml}</strong><span>${esc(T('เว็บที่ใช้ได้ยังไม่มีประกาศที่บอกครบทั้งราคา ขนาด และจุด จึงไม่ใช่ศูนย์', 'No usable site has a listing here with a price, a size and a point yet: this is not a zero'))}</span><button type="button" class="btn quiet" data-action="leave-area">${esc(T('ดูพื้นที่ที่มีประกาศ', 'View the areas with listings'))}</button></div>`;
  }
  return '';
}

/* ---------- District (เขต/อำเภอ) ---------- */

export function renderArea(p, classOf, ctx = {}) {
  if (!p) return '';
  const unit = ctx.unit, a = p.area, price = unit.id === 'price';
  const place = placeName(a), placeHtml = placeHTML(a), prov = provinceName(a.province);
  const tie = t => (t ? T(' (ร่วม)', ' (tied)') : '');
  const rank = p.rank ? `<p class="rank-line">${pic('rank')}${esc(T(`${price ? `${DATASET.priceShortTh}สูงอันดับ` : 'อันดับ'} ${num(p.rank)}${tie(p.rankTied)} จาก ${num(p.rankOf)} เขต/อำเภอที่มี${price ? 'ราคา' : 'ประกาศ'}`,
    `${price ? `${DATASET.priceShortEn} rank` : 'Rank'} ${num(p.rank)}${tie(p.rankTied)} of ${districts(p.rankOf)} with ${price ? 'a price' : 'listings'}`))}${p.rankProvince && p.rankProvinceOf > 1 ? esc(T(` · ${num(p.rankProvince)}${tie(p.rankProvinceTied)} จาก ${num(p.rankProvinceOf)} ใน${prov}`, ` · ${num(p.rankProvince)}${tie(p.rankProvinceTied)} of ${num(p.rankProvinceOf)} in ${prov}`)) : ''}</p>` : '';
  const listLimit = 30;
  const share = p.count && p.provinceCount ? `${num(p.count)}/${num(p.provinceCount)}` : '—';
  const shareDetail = p.count && p.provinceCount ? T(`${num(p.count)} จาก ${listings(p.provinceCount)}ของ${prov}`, `${num(p.count)} of ${listings(p.provinceCount)} in ${prov}`) : '';
  const other = EN() ? (a.nameEn ? `<p class="subtle" lang="th" translate="no">${esc(areaLabelTh(a))}</p>` : '') : a.nameEn ? `<p class="subtle">${esc(a.nameEn)}</p>` : '';
  const head = `<section class="detail-head">
      <button type="button" class="btn quiet back" data-action="back">${esc(T('กลับ', 'Back'))}</button>
      <p class="eyebrow">${esc(districtWord(a.province))} · <button type="button" class="link-button" data-action="select-province" data-id="${esc(a.province)}">${esc(prov)}</button></p>
      <h2>${placeHtml}</h2>${other}
      ${rank}
      <div class="metrics compact">${priceTile(p.price, ctx, place)}${metricTile(p.count, T('ประกาศ', plural(p.count, 'listing', 'listings')), 'relief', ctx.countNote || '')}${metricTile(share, T(`ของ${prov}`, `of ${prov}`), 'province', shareDetail)}${metricTile(p.byGroup[0]?.count || 0, p.byGroup[0]?.short || '', 'date', p.byGroup[0]?.label || '')}</div>
      ${selectionNote(p, placeHtml, ctx)}
      ${actionBar({kind: 'area', area: {place, province: prov}})}
      <div class="detail-actions">${p.count ? `${tableButton()}${chartsButton()}` : ''}${link(productionLink({province: a.province, area: a.id}), T('ดูใน CityMETER', 'View in CityMETER'), 'btn quiet source-link')}</div>
    </section>
`;
  const boundary = `${placeHtml} ${esc(prov)}`;
  if (!p.count) return `${head}${trendSection(ctx)}${provenance(ctx, boundary, {trend: trendOf(ctx)})}`;
  const sizes = sizeSection(p.sizes, [{name: prov, sizes: ctx.provinceSizes}, {name: T('ทั้งประเทศ', 'Thailand'), sizes: ctx.countrySizes}], {here: T(`${districtWord(a.province)}นี้`, 'Here'), like: ctx.like?.province || ctx.like?.country, ref: ctx.like?.province ? prov : T('ทั้งประเทศ', 'the whole country'), fillOf: ctx.fillOf});
  return `${head}    ${sizes}${oddLine(p.price)}
    <section class="panel-section"><div class="section-heading">${heading('relief', T('ประกาศ', 'Listings'))}<span class="hint">${esc(T('ราคาต่อตารางวาสูงก่อน', 'highest price per square wah first'))}</span></div>${listingList(p.rows.slice(0, listLimit), {fill: ctx.fill})}
      ${p.rows.length > listLimit ? moreButton(p.count) : ''}</section>
    <section class="panel-section" data-section="ages"><div class="section-heading">${heading('date', T('ลงประกาศมานานแค่ไหน', 'How long ago they were listed'))}<span class="hint">${esc(T('ประกาศ', 'listings'))}</span></div>${groupBars(p.byGroup)}</section>
    ${sourcesSection(p.sources, ctx)}
    ${trendSection(ctx)}
    ${provenance(ctx, boundary, {trend: trendOf(ctx)})}`;
}

/* ---------- Offer ---------- */

const chip = (kind, html, title = '') => `<span class="fact-chip"${title ? ` title="${esc(title)}"` : ''}>${kind ? pic(kind) : ''}${html}</span>`;

export function renderListing(d, ctx = {}) {
  if (!d) return '';
  const r = d.row, prov = provinceName(r.province), band = bandOf(r.size);
  const areaChip = d.area
    ? `<button type="button" class="fact-chip" data-action="select-area" data-id="${esc(d.area.id)}">${pic('area')}${placeHTML(d.area)} · ${esc(prov)}</button>`
    : `<button type="button" class="fact-chip" data-action="select-province" data-id="${esc(r.province)}">${pic('province')}${esc(prov)}</button>`;
  // What the seller asks leads the record: per square wah, the whole amount and the size it is asked for, then the day it was listed.
  const priceTitle = T('ราคาที่ผู้ขายขอในประกาศ · ไม่ใช่ราคาซื้อขายจริงหรือราคาประเมิน', 'What the seller asks in the offer · not a transaction and not a valuation');
  const perRai = r.wah >= WAH_PER_RAI ? ` · ${T(`ไร่ละ ${wholeText({ask: r.ask / r.wah * WAH_PER_RAI})}`, `${wholeText({ask: r.ask / r.wah * WAH_PER_RAI})} per rai`)}` : '';
  const priceBlock = `<div class="listing-price" title="${esc(priceTitle)}"><p class="eyebrow">${esc(T(DATASET.priceTh, cap(DATASET.priceEn)))}</p>
    <p class="listing-amount"><i class="price-swatch" style="background:${esc(ctx.fill?.(r) || 'var(--data-no-data)')}" aria-hidden="true"></i><span class="data-number">${num(r.unitAsk)}</span> ${esc(PER_UNIT())}</p>
    <p class="listing-made">${esc(T(`ทั้งแปลง ${wholeText(r)}${perRai}`, `whole plot ${wholeText(r)}${perRai}`))}</p>
    <p class="listing-when">${pic('date')}${esc(cap(evidenceText(r)))}${d.group ? esc(` · ${d.group.short}`) : ''}</p></div>`;
  const odd = r.odd ? `<p class="fact-line" data-odd>${pic('price', 'fact-icon')}<span>${esc(T('ราคาหรือขนาดที่ประกาศบอกผิดปกติ จึงไม่นับในค่ากลาง ตรวจที่หน้าประกาศ', 'The price or the size this offer states is implausible: it is in no median. Check it on the listing page'))}</span></p>` : '';
  const sizeChip = chip('area', nw(esc(metricSizeText(r.wah))), T('1 ไร่ = 4 งาน = 400 ตารางวา = 1,600 ตารางเมตร', '1 rai = 4 ngan = 400 square wah = 1,600 square metres'));
  const bandChip = band ? `<button type="button" class="fact-chip" data-action="filter-size" data-value="${esc(band.id)}">${pic('relief')}${esc(T(`ช่วง ${band.th}`, `band: ${band.en}`))}</button>` : '';
  const subChip = r.sub ? chip('', thai(r.sub)) : '';
  const pointChip = hasPoint(r) ? `<span class="fact-chip is-quiet" data-point="seller" title="${esc(pointText(r.pinId))}">${pic('maps')}${esc(isPlaced(r) ? UNVERIFIED() : T('จุดโดยประมาณ', 'approximate position'))}</span>` : '';
  // The source stands right under the price: its name, what the reader finds there, and the way to the offer's own page.
  const from = (ctx.sources || []).find(x => x.name === r.site), go = r.url || from?.url || '';
  const credit = `<div class="listing-credit" data-site="${esc(r.site)}"><p class="eyebrow">${esc(T('ประกาศจาก', 'Listed on'))}</p><p class="credit-name">${thai(r.site)}</p><p class="hint">${esc(T('รูป รายละเอียด และผู้ติดต่ออยู่ที่หน้าประกาศ ประกาศอาจถูกปิดหรือแก้ราคาไปแล้ว', 'Photographs, details and the contact are on the listing page; the offer may have closed or changed its price since'))}</p>${go ? link(go, r.url ? T(`เปิดประกาศที่ ${r.site}`, `Open the listing on ${r.site}`) : T(`ไปที่ ${r.site}`, `Go to ${r.site}`), 'btn primary source-link') : ''}</div>`;
  const same = d.duplicates.length ? `<section class="panel-section"><div class="section-heading">${heading('relief', T('ประกาศอื่นของแปลงเดียวกัน', 'Other listings of the same plot'))}</div>${listingList(d.duplicates, {fill: ctx.fill})}</section>` : '';
  const parent = d.parent ? `<p class="fact-line">${pic('relief', 'fact-icon')}<span>${esc(T('ประกาศซ้ำของแปลงเดียวกัน ไม่นับในยอด', 'A second listing of the same plot, in no total'))} · <button type="button" class="link-button" data-action="select-listing" data-id="${esc(d.parent.id)}">${esc(T('ดูประกาศหลัก', 'See the main listing'))}</button></span></p>` : '';
  return `<section class="detail-head listing">
      <button type="button" class="btn quiet back" data-action="back">${esc(T('กลับ', 'Back'))}</button>
      <div class="identity">${cueMarkup(r.series, {className: 'identity-cue', fill: ctx.fill?.(r) || ''})}<div><p class="eyebrow">${esc(T('ที่ดินประกาศขาย', 'Land for sale'))}</p><h2>${esc(sizeText(r.wah))}</h2></div></div>
      ${priceBlock}${odd}${credit}
      <div class="fact-chips">${areaChip}${sizeChip}${bandChip}${subChip}${pointChip}</div>
      ${isPlaced(r) && !r.odd ? `<p class="hint circle-note">${esc(T('วงกลมประบนแผนที่มีพื้นที่เท่าขนาดที่ประกาศบอก ไม่ใช่รูปแปลงและไม่ใช่แนวเขต', 'The dashed circle on the map covers the area the offer states: it is not the plot’s shape and not its boundary'))}</p>` : ''}${parent}
    </section>
    ${ctx.compare ? compareBlock(ctx.compare, {area: d.area, province: r.province, band, fillOf: ctx.fillOf}) : ''}
    ${accessFacts(r)}${same}${checklistSection(ctx.checklist)}
    ${provenance(ctx, `${d.area ? `${placeHTML(d.area)} ` : ''}${esc(prov)}`)}`;
}

/* ---------- filters in use ---------- */

export function renderFilterChips(values, labels) {
  const chips = [];
  // A search the reader typed is theirs: on an English page it is never sent to the dictionary.
  const push = (key, text, own = false) => chips.push(`<li${own && EN() ? ' translate="no"' : ''}><button type="button" class="filter-chip" data-action="clear-filter" data-id="${esc(key)}" aria-label="${esc(T('ล้างตัวกรอง', 'Clear the filter'))} · ${esc(text)}"><span>${esc(text)}</span><i aria-hidden="true">×</i></button></li>`);
  if (values.search) push('search', T(`ค้นหา “${values.search}”`, `Search “${values.search}”`), true);
  if (values.group) push('group', labels.group[values.group] || values.group);
  if (values.size) push('size', labels.size[values.size] || values.size);
  if (values.province) push('province', labels.province[values.province] || values.province);
  return chips.length ? `<ul class="filter-chips" aria-label="${esc(T('ตัวกรองที่ใช้อยู่', 'Active filters'))}">${chips.join('')}<li><button type="button" class="filter-chip clear-all" data-action="clear-filter" data-id="all">${esc(T('ล้างทั้งหมด', 'Clear all'))}</button></li></ul>` : '';
}
