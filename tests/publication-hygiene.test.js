/**
 * Publication hygiene: the research sheet stays internal. No sheet, document, deck or Drive file id may stand in the
 * tree, in a link or bare, and no spreadsheet file either; a source is named by its title, tab, export date and SHA-256
 * (data/listings.json `meta.master`). The repository's own files (the shared shell apart, which is the family's) name no
 * production API address, none of the words kept for internal work, and nobody the research was done for.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', 'evidence', 'dist', '.handoff-stage', '.cache']);
const LINK = /(?:docs\.google\.com\/(?:spreadsheets|document|presentation)\/d\/|drive\.google\.com\/(?:file\/d\/|drive\/folders\/|open\?id=))[A-Za-z0-9_-]{20,}/;
const bareId = text => [...text.matchAll(/['"`](1[A-Za-z0-9_-]{32,43})['"`]/g)].some(m => /[A-Z]/.test(m[1]) && /[a-z]/.test(m[1]));
// Built from pieces so this file does not hold the words it looks for.
const WORDS = ['lando' + 'meter\\.com/api', 'city' + 'meter-pages-deploy', 'sso-city' + 'meter', 'yo' + 'lk', 'own' + 'days', '\\bcb' + 're\\b', 'clau' + 'de', 'chat' + 'gpt'];
const INTERNAL = new RegExp([...WORDS, 'mon' + 'tri(?!-th)'].join('|'), 'i');
const TEXT = /\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest)$/;

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out); else out.push(p);
  }
  return out;
}
const family = rel => rel.startsWith('js/shell/') || rel === 'tests/shell.test.js' || rel.startsWith('assets/lds/');   // the family's shared bytes

test('no sheet, document or Drive file id and no spreadsheet file in the tree', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p);
    assert.ok(!/\.(xlsx|xls|ods|csv)$/i.test(rel), `${rel}: no spreadsheet file`);
    if (!TEXT.test(rel) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    assert.ok(!LINK.test(text), `${rel}: a link with a Google file id`);
    assert.ok(!bareId(text), `${rel}: a bare Google file id`);
  }
});

test('the patterns catch an id and pass a placeholder or a hash', () => {
  assert.ok(LINK.test(`https://docs.google.com/spreadsheets/d/1${'aB_'.repeat(14)}/edit`));
  assert.ok(!LINK.test('https://drive.google.com/file/d/private/view'));
  assert.ok(bareId(`'1${'aB_'.repeat(14)}x'`));
  assert.ok(!bareId(`'${'0f'.repeat(32)}'`));
  assert.ok(INTERNAL.test('https://lando' + 'meter.com/api/x') && !INTERNAL.test('https://github.com/montri-th/office'));
});

test('the repository’s own files name no production API address, no internal word and no client of the research', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p).split('\\').join('/');
    if (family(rel) || !TEXT.test(rel) || statSync(p).size > 20e6) continue;
    // a public road may carry one of these words as its name (data/listings.json, roads: from OpenStreetMap)
    let own = readFileSync(p, 'utf8'); if (rel === 'data/listings.json') own = JSON.stringify({...JSON.parse(own), roads: []});
    const hit = own.match(INTERNAL);
    assert.ok(!hit, `${rel}: ${hit?.[0]}`);
  }
});

test('no credential-like string and no LDS library file in the tree', () => {
  const secret = /(gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p);
    assert.ok(!/Landometer-Design-System|Location-Intelligence-Profile/.test(rel), `${rel}: the LDS library is not distributed`);
    if (!TEXT.test(rel) || statSync(p).size > 20e6) continue;
    assert.ok(!secret.test(readFileSync(p, 'utf8')), `${rel}: a credential-like string`);
  }
});

test('the documents never quote the owner: a request is written as a request', () => {
  for (const rel of ['AGENTS.md', 'DATA_METHOD.md', 'PRODUCT_STATEMENT.md', 'README.md', 'llms.txt', 'handoff/README.md', 'handoff/VERIFICATION.md']) {
    const text = readFileSync(join(ROOT, rel), 'utf8');
    assert.doesNotMatch(text, /VERBATIM|คำต่อคำ|คำสั่งเจ้าของ|owner said|Owner \d{4}-\d{2}-\d{2} \d{2}:\d{2}/i, rel);
  }
  // The three documents a reader opens say what a figure is not, and that the page does not hold the whole market.
  const {counts: k} = JSON.parse(readFileSync(join(ROOT, 'data/listings.json'), 'utf8')).meta, n = k.priced.toLocaleString('en-US');
  for (const rel of ['DATA_METHOD.md', 'README.md', 'PRODUCT_STATEMENT.md']) {
    const text = readFileSync(join(ROOT, rel), 'utf8');
    assert.ok(text.includes(`${n} ประกาศ`), `${rel}: how many offers stand behind the median`);
    assert.match(text, /ไม่ใช่ราคาซื้อขาย/, rel); assert.match(text, /ไม่ใช่ราคาตลาด|ไม่ใช่ทั้งตลาด|ไม่ใช่ทุกแปลงที่ขายอยู่/, rel);
  }
});
