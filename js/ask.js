/**
 * Contextual outbound actions: the next question a reader has at a view, answered outside the demo.
 *
 *  - ถาม Google AI — Google Search with a question written for the view: a district, or the country/province overview
 *    (land on offer and what it asks). Google answers at the top of the results (AI Overview) and its AI Mode
 *    tab carries the question on. Never a link straight into AI Mode (`udm=50`): Google stops one that comes from
 *    another site at “Continue with this search?” (Hotel 0.3.3, measured 2026-11-02);
 *  - Google Maps — a search by the dataset's words + district + province.
 *
 * A listing has no action here: its own source link is in its card, and the page never builds a search or a street
 * view from a listing.
 *
 * Pure: builds labels and https URLs from public place names only (no user data, no internal ids). The Google names on
 * the buttons say where the answers come from (owner rule: no caveat lines). Nothing from Google's answers enters the
 * data. An English page asks in English, with the English names the data gives.
 */
import {T, EN} from './words.js';

const enc = encodeURIComponent;
export const googleAskURL = q => `https://www.google.com/search?q=${enc(q)}`;
export const mapsSearchURL = q => `https://www.google.com/maps/search/?api=1&query=${enc(q)}`;

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const join = (...parts) => clean(parts.filter(Boolean).join(' '));
/**
 * ctx: {kind: 'area'|'overview', area?: {place, province}, province?}; names arrive in the page's language.
 * → [{id, label, href}] in display order (only the actions that apply).
 */
export function contextActions(ctx = {}) {
  const out = [];
  const add = (id, label, href) => { if (href) out.push({id, label, href}); };
  const ai = T('ถาม Google AI', 'Ask Google AI');
  if (ctx.kind === 'area' && ctx.area) {
    const where = EN() ? [clean(ctx.area.place), clean(ctx.area.province)].filter(Boolean).join(', ') : join(ctx.area.place, ctx.area.province);
    add('ai', ai, googleAskURL(EN()
      ? `Land for sale in ${where}: what price per square wah do listings ask now, and which roads or projects may change it?`
      : `ที่ดินขายใน${where} ตอนนี้ขอราคาตารางวาละเท่าไร และมีถนนหรือโครงการใดที่อาจทำให้ราคาเปลี่ยน`));
    add('maps', 'Google Maps', mapsSearchURL(EN() ? `land for sale ${where}` : `ขายที่ดิน ${where}`));
  } else if (ctx.kind === 'overview') {
    const where = clean(ctx.province) || T('ประเทศไทย', 'Thailand');
    add('ai', ai, googleAskURL(EN()
      ? `Land for sale in ${where}: what price per square wah do listings ask now, and in which districts?`
      : `ที่ดินขายใน${where} ตอนนี้ขอราคาตารางวาละเท่าไร และอำเภอไหนถูกหรือแพง`));
  }
  return out;
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** The action bar (icon + short label). '' when nothing applies. */
export function actionBar(ctx) {
  const list = contextActions(ctx);
  if (!list.length) return '';
  return `<div class="ask-bar" role="group" aria-label="${esc(T('ค้นต่อใน Google', 'Search on in Google'))}">${list.map(a => `<a class="ask-link ask-${esc(a.id)}" href="${esc(a.href)}" target="_blank" rel="noopener noreferrer"><i class="pictogram pic-${esc(a.id)}" aria-hidden="true"></i><span>${esc(a.label)}</span></a>`).join('')}</div>`;
}
