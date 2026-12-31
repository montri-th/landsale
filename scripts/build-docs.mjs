#!/usr/bin/env node
/**
 * Write the documents that carry figures from the data, so that a new export of the research sheet needs a rebuild and
 * nothing typed by hand: README.md, DATA_METHOD.md, PRODUCT_STATEMENT.md, llms.txt and handoff/product-brief.json.
 *
 *   node scripts/build-docs.mjs            # write them (after scripts/build-data.py, or after a change of version or tag)
 *   node scripts/build-docs.mjs --check    # say which are out of step and end with 1 (tests/release.test.js runs this)
 *
 * It reads the files of data/, js/dataset.js (the dataset's words), package.json (version) and index.html (cache tag; the
 * release date is the tag's). It takes nothing from the clock. AGENTS.md, design-intent.json and handoff/VERIFICATION.md are
 * written by hand: they hold rules, or record one check on one day.
 */
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DATASET as D} from '../js/dataset.js';
import {setLanguage, dateText, num} from '../js/words.js';
import {setProvinces, decodeDataset, filterRows, priceStats, provinceName, PRICE_FEW_N, COMPARE_MIN_N, NEAR_ROAD_M} from '../js/model.js';
import {buildAreaIndex} from '../js/areas.js';
import {SAY_MIN_N} from '../js/price-compare.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(ROOT, f), 'utf8'), json = f => JSON.parse(read(f));
const raw = json('data/listings.json'), history = json('data/history.json'), official = json('data/official.json'), checks = json('data/checklist.json').rows, pkg = json('package.json'), shell = json('js/shell/manifest.json').version;
const {meta} = raw, k = meta.counts, tag = read('index.html').match(/js\/app\.js\?v=(\d{8}-r\d+)/)[1], released = `${tag.slice(0, 4)}-${tag.slice(4, 6)}-${tag.slice(6, 8)}`;
const slug = D.repository.split('/').at(-1), live = `https://montri-th.github.io/${slug}/`;
const areas = json('data/area-index.json'); setProvinces(areas.provinces);
const index = buildAreaIndex(areas), rows = filterRows(decodeDataset(raw, index).rows, {}), stats = priceStats(rows);
const byProvince = new Map(); for (const r of rows) (byProvince.get(r.province) || byProvince.set(r.province, []).get(r.province)).push(r);
const ranked = [...byProvince].map(([code, list]) => ({code, s: priceStats(list)})).filter(x => x.s.n >= COMPARE_MIN_N).sort((a, b) => b.s.median - a.s.median);
const top = ranked[0], low = ranked.at(-1), baht = v => num(Math.round(v)), signed = v => (v < 0 ? `−${num(-v)}` : num(v));
const H = history.meta, like = history.areas.TH.like, told = Object.entries(history.areas).filter(([c, a]) => c !== 'TH' && a.like && (a.like.low > 0 || a.like.high < 0)), ranged = Object.entries(history.areas).filter(([c, a]) => c !== 'TH' && a.like);
const half = q => `${q.slice(5) === 'H1' ? 'ครึ่งแรก' : 'ครึ่งหลัง'}ปี ${Number(q.slice(0, 4)) + 543}`, halfEn = q => `the ${q.slice(5) === 'H1' ? 'first' : 'second'} half of ${q.slice(0, 4)}`;
const quarter = official.index.rows.at(-1), qText = `ไตรมาส ${quarter[0].slice(5)}/${quarter[0].slice(0, 4)}`;
const cut = meta.left.map(x => `${x.name} ${num(x.rows)} (${x.th})`).join(' · '), read1 = dateText(meta.asOf), used = raw.sites.filter(s => s.offers);
const bandRows = raw.bands.map(b => `| ${b.th} | ${num(k.bands[b.id].n)} | ${baht(k.bands[b.id].median)} |`).join('\n');
const siteRows = used.map(s => `| ${s.url ? `[${s.name}](${s.url})` : s.name} | ${num(s.offers)} |`).join('\n');
const pinRows = raw.pins.map(p => `| ${p.th} | ${num(k.pins[p.id])} | ${p.id === 'map_query' ? 'โปร่ง ไม่มีวงกลมขนาดแปลง' : 'ทึบ'} |`).join('\n');
const range = meta.range, one = 'หนึ่งประกาศ = ที่ดินหนึ่งแปลงที่มีคนประกาศขายบนเว็บ ณ วันที่ลงประกาศ ไม่ใช่ที่ดินว่าง ไม่ใช่โฉนด และไม่ใช่การซื้อขายที่เกิดขึ้นแล้ว';
const finding = `ค่ากลาง ${baht(stats.median)} บาทต่อตารางวา ครึ่งหนึ่งอยู่ระหว่าง ${baht(stats.q1)}–${baht(stats.q3)} จาก ${num(stats.n)} ประกาศใน ${k.provinces} จังหวัด`;
const change = `ประกาศที่ลง${half(H.target)} ขอ${like.change < 0 ? 'ต่ำกว่า' : 'สูงกว่า'}ที่ลง${half(H.base)} ราว ${num(Math.abs(like.change))}% เมื่อเทียบแปลงขนาดใกล้กันในอำเภอเดียวกัน (ช่วงที่เป็นไปได้ ${signed(like.low)} ถึง ${signed(like.high)}% · ${num(like.n)} ประกาศ)`;
const rebuild = `python3 -I scripts/measure-access.py --help     # ระยะถึงถนนและสถานี จากไฟล์ OpenStreetMap ทั้งประเทศ
python3 -I scripts/build-history.py --help       # ผู้ขายขอเปลี่ยนไปอย่างไร จากทุกประกาศของทะเบียนวิจัย
python3 -I scripts/build-data.py --help          # ไฟล์ข้อมูลของหน้า
node scripts/build-docs.mjs && npm test`;

const README = `# CityMETER: ${D.nameEn}

เดโมเว็บของชุดข้อมูล **${D.nameEn}** (${meta.datasetTh}) ในครอบครัวเดโม CityMETER · รุ่น ${pkg.version} · ${dateText(released)}

ที่ดินประกาศขายแต่ละอำเภอ ขอราคาเท่าไรต่อตารางวา และแปลงขนาดใกล้กันที่อื่นขอเท่าไร: **${finding}** (อ่านข้อมูล ${read1} · ประกาศลงระหว่าง ${dateText(meta.dates[0])} – ${dateText(meta.dates[1])}) เป็นราคาที่ผู้ขายขอ ไม่ใช่ราคาตลาดและไม่ใช่ราคาซื้อขาย

- หน้าเว็บ: ${live} (ภาษาอังกฤษ: \`?lang=en\`)
- วิธีจัดทำข้อมูล: [DATA_METHOD.md](DATA_METHOD.md) · Product statement: [PRODUCT_STATEMENT.md](PRODUCT_STATEMENT.md) · กติกาสำหรับผู้แก้ repo: [AGENTS.md](AGENTS.md)

## สิ่งที่สำรวจได้

- แผนที่ประเทศ: ป้ายราคาข้างจังหวัด สีเดียวกัน = ราคาเดียวกันทุกที่บนหน้า · เส้นประ = จาก 1–${PRICE_FEW_N - 1} ประกาศ เส้นทึบ = ${PRICE_FEW_N} ประกาศขึ้นไป
- ราคาตามขนาดแปลงของจังหวัดหรืออำเภอที่เปิด วางข้างจังหวัดและทั้งประเทศ พร้อมหนึ่งประโยคว่าต่างกันจริงหรือยังบอกไม่ได้
- แต่ละแปลง: ราคาต่อตารางวาและทั้งแปลง ขนาด วันที่ลงประกาศ ถนนและสถานีใกล้หมุด วงกลมประเท่าขนาดแปลงบนแผนที่ แปลงขนาดใกล้กันในอำเภอเดียวกัน และปุ่มไปหน้าประกาศต้นทาง
- ผู้ขายขอเปลี่ยนไปอย่างไร ข้างดัชนีราคาที่ดินเปล่าของศูนย์ข้อมูลอสังหาริมทรัพย์ และเรื่องที่ต้องตรวจก่อนวางมัดจำ ${checks.length} ข้อ
- ค้นด้วยถนน ตำบล อำเภอ จังหวัด หรือรหัสประกาศ · กรองด้วยขนาดแปลงและเวลาที่ลงประกาศ · ทุกมุมมองมีลิงก์ถาวรและแชร์ได้

## ใช้งาน

\`\`\`sh
npm test          # ชุดตรวจทั้งหมด (node --test)
npm start         # เปิดหน้าเว็บในเครื่องที่ http://127.0.0.1:4173/
\`\`\`

แผงบริบทของพื้นที่อ่านไฟล์ของ CityMETER · Administrative Area ที่วางข้างกันบนเว็บเดียวกัน (\`../administrativearea/\`) ถ้าเปิดลำพังส่วนนั้นจะบอกว่ายังไม่มีข้อมูล ส่วนอื่นทำงานครบ

## ข้อมูล

| ไฟล์ | คืออะไร |
|---|---|
| \`data/listings.json\` | ${num(k.rows)} ประกาศที่หน้าแสดง พร้อม \`meta\` (แหล่ง วันที่ วิธีนับ สิทธิ์ จำนวน) ชื่อถนนและสถานี |
| \`data/history.json\` | ค่ากลางตามครึ่งปีที่ลงประกาศ และการเปลี่ยนที่เทียบแปลงคล้ายกัน |
| \`data/official.json\` | ดัชนีราคาที่ดินเปล่าของศูนย์ข้อมูลอสังหาริมทรัพย์ และรอบราคาประเมินของกรมธนารักษ์ |
| \`data/checklist.json\` | เรื่องที่ต้องตรวจก่อนวางมัดจำ พร้อมหน้าของหน่วยงาน |
| \`data/area-index.json\` · \`data/provinces.geojson\` · \`data/frames/\` | รหัส ชื่อ และเส้นขอบจังหวัดกับเขต/อำเภอ ของครอบครัวเดโม |
| \`data/build-report.json\` · \`data/freshness.json\` | ผลการสร้างข้อมูล และวันที่ของแต่ละแหล่ง |

## สิทธิ์และที่มา

- ${meta.rights.th} (อ่านเงื่อนไข ${dateText(meta.rights.readOn)})
- ไม่เผยแพร่: ชื่อและข้อความของประกาศ ที่อยู่ เบอร์โทร ชื่อผู้ขายหรือนายหน้า และภาพ
- ถนน สถานี และอาคารจาก © OpenStreetMap contributors (ODbL) · แผนที่ฐาน OpenFreeMap / OpenMapTiles · ขอบเขตปกครองจาก CityMETER
- โลโก้และฟอนต์ตามใบอนุญาตใน \`assets/\` · repo นี้ไม่ให้สิทธิ์เปิดกว้างกับข้อมูล
`;

const METHOD = `# CityMETER · ${D.nameEn} — data and method

รุ่น ${pkg.version} · อ่านข้อมูล ${read1} · ประกาศลงระหว่าง ${dateText(meta.dates[0])} – ${dateText(meta.dates[1])}

## 1. วิธีนับ — อ่านตัวเลขในหน้าอย่างไร

- ${one}
- **ราคาที่ขอต่อตารางวา** = ราคาทั้งแปลงที่ประกาศขอ ÷ ขนาดที่ประกาศบอก (1 ตารางวา = 4 ตารางเมตร · 1 ไร่ = 400 ตารางวา) ไม่ใช่ราคาซื้อขายจริง และไม่ใช่ราคาประเมิน
- **ค่ากลาง** = ค่าตรงกลางเมื่อเรียงราคาต่อตารางวาของประกาศในพื้นที่นั้น แสดงตั้งแต่ 1 ประกาศและบอกจำนวนเสมอ เส้นประ = จาก 1–${PRICE_FEW_N - 1} ประกาศ
- ${meta.show.th}
- ไม่มีสี = ยังไม่มีประกาศที่ใช้ได้ที่นั่น ไม่ใช่ศูนย์ และไม่ได้แปลว่าไม่มีที่ดินขาย

ผลของข้อมูลรุ่นนี้: ${finding} · จังหวัดที่ค่ากลางสูงสุดในกลุ่มที่มี ${COMPARE_MIN_N} ประกาศขึ้นไปคือ${provinceName(top.code)} ${baht(top.s.median)} (จาก ${num(top.s.n)} ประกาศ) ต่ำสุดคือ${provinceName(low.code)} ${baht(low.s.median)} (จาก ${num(low.s.n)} ประกาศ)

## 2. ประกาศมาจากไหน

ทะเบียนวิจัย Land for Sale Thailand ของทีม CityMETER เลือกเฉพาะประกาศที่บอกครบทั้งราคา ขนาด และจุดบนแผนที่ ได้ ${num(k.sheetRows)} แถว ตัดออก ${num(k.sheetRows - k.rows)} แถว: ${cut} เหลือ ${num(k.rows)} ประกาศ

| เว็บ | ประกาศที่แสดง |
|---|---:|
${siteRows}

- ${meta.rights.th}
- เว็บที่มีแต่ลิงก์ ไม่ได้นำประกาศมาแสดง: ${meta.refer.map(x => x.name).join(', ')}
- ไม่เผยแพร่ชื่อและข้อความของประกาศ ที่อยู่ เบอร์โทร ชื่อผู้ขายหรือนายหน้า และภาพ

## 3. ช่วงที่นับ

ราคาต่อตารางวาเข้าค่ากลางเมื่อแปลงมีขนาด ${num(range.area[0])}–${num(range.area[1])} ตารางวา ขอทั้งแปลง ${num(range.ask[0])}–${num(range.ask[1])} บาท และขอต่อตารางวา ${num(range.per[0])}–${num(range.per[1])} บาท นอกช่วงนี้มักเกิดจากพิมพ์หน่วยหรือศูนย์ผิด หน้าเว็บจึงแสดงไว้แต่ไม่นับ (${k.odd} ประกาศในรุ่นนี้) ช่วงนี้เป็นกติกาของทีมวิจัย ไม่ใช่เกณฑ์ของหน่วยงานใด

## 4. เทียบเฉพาะแปลงขนาดใกล้กัน

แปลงเล็กขอต่อตารางวาแพงกว่าแปลงใหญ่มาก ค่ากลางของพื้นที่จึงขึ้นกับว่าที่นั่นมีแปลงขนาดใด หน้าเว็บแบ่งห้าขนาด:

| ขนาดแปลง | ประกาศที่นับ | ค่ากลาง บาท/ตร.ว. |
|---|---:|---:|
${bandRows}

ประโยค “เทียบแปลงขนาดเดียวกัน” ใต้ตารางคิดดังนี้: เอาราคาต่อตารางวาของแต่ละประกาศในพื้นที่หารด้วยค่ากลางของแปลงขนาดเดียวกันในจังหวัดหรือทั้งประเทศ แล้วใช้ค่ากลางของผลหารนั้น บอกเมื่อมีอย่างน้อย ${SAY_MIN_N} ประกาศ พร้อมช่วงที่ค่ากลางอาจอยู่ (90%) ถ้าช่วงนั้นคร่อมศูนย์ หน้าเว็บบอกว่ายังบอกไม่ได้ · ป้าย “ข้ออนุมาน” = ข้อสรุปจากตัวเลขบนหน้า ไม่ใช่สิ่งที่ผู้ขายหรือหน่วยงานพูด

## 5. ผู้ขายขอเปลี่ยนไปอย่างไร

${change}

- ใช้ทุกประกาศของทะเบียนวิจัยที่อยู่ในช่วงของข้อ 3 (${num(H.rows)} ประกาศ) รวมประกาศที่ไม่มีจุดบนแผนที่ ใช้เฉพาะเป็นตัวเลขรวม
- วิธี: อธิบาย log ของราคาต่อตารางวาด้วยอำเภอ ขนาดแปลง (เส้นโค้ง) และครึ่งปีที่ลงประกาศ ช่วงที่เป็นไปได้มาจากการสุ่มอำเภอซ้ำ 2,000 รอบ
- บอกรายจังหวัดเมื่อมีอย่างน้อย 300 ประกาศใน 5 อำเภอ (${ranged.length} จังหวัด) ในจำนวนนั้นบอกทิศได้ ${told.length} จังหวัด: ${told.map(([c, a]) => `${provinceName(c)} ${signed(a.like.change)}%`).join(' · ')}
- ประกาศเก่าคือประกาศที่ยังเปิดอยู่ตอนอ่าน แปลงที่ขายไปแล้วหายจากเว็บ จึงไม่ใช่ประวัติราคา และห้ามลากเส้นต่อไปข้างหน้า
- ข้างกันแสดง ${official.index.th} ของ${official.index.source}: ${qText} อยู่ที่ ${num(quarter[1])} เปลี่ยน ${signed(quarter[2])}% จากปีก่อน เป็นคนละชุดกับประกาศ จึงไม่ต่อเป็นเส้นเดียวกัน

## 6. ถนนและสถานีใกล้แปลง

- ถนนสายหลักที่ใกล้หมุดที่สุดและระยะเส้นตรง คิดจากถนนระดับ trunk, primary และ secondary ของ OpenStreetMap ทั้งประเทศ · ไม่เกิน 15 เมตรเขียนว่า “ติดหรืออยู่บนแนวถนน” · ค้นด้วยชื่อถนนได้เมื่อห่างไม่เกิน ${num(NEAR_ROAD_M)} เมตร
- สถานีรถไฟฟ้าหรือรถไฟชานเมืองที่ใกล้ที่สุดในระยะ 3 กิโลเมตร ชื่อจาก CityMETER · Transit
- ทั้งสองอย่างวัดจากหมุดของผู้ขาย บอกไม่ได้ว่าแปลงติดถนนหรือมีทางเข้าออก

## 7. จุดบนแผนที่ วงกลม และอาคาร

| จุดมาจาก | ประกาศ | สัญลักษณ์ |
|---|---:|---|
${pinRows}

- ${meta.point.th}
- รัศมีของวงกลม = รากที่สองของ (พื้นที่ ÷ π) เช่น 1 ไร่ รัศมีราว 23 เมตร
- อาคาร 3 มิติรอบแปลงมาจากแผนที่ฐาน (OpenStreetMap) และ CityMETER Building V4 เป็นบริบท ไม่ผูกประกาศกับอาคารใด

## 8. ก่อนวางมัดจำ

ประกาศไม่บอกเรื่องเหล่านี้ หน้าเว็บจึงชี้ไปหน้าของหน่วยงาน (ตรวจลิงก์ ${dateText(checks[0].checked)}): ${checks.map(c => c.th).join(' · ')} · ราคาประเมินของกรมธนารักษ์เป็นคนละเรื่องกับราคาที่ขอ หน้าจังหวัดบอกรอบที่ใช้อยู่

## 9. บริบทของพื้นที่

คนในทะเบียนราษฎรของประเทศ จังหวัด และอำเภอ อ่านจาก CityMETER · Administrative Area เป็นบริบท ไม่ใช่จำนวนผู้ซื้อ

## 10. สี

ราคาใช้สเกล LDS \`price\` จำนวนใช้ \`count\` (41 ค่า ตัวเดียวกันบนพื้นสว่างและมืด) สีเดียวกัน = ราคาเดียวกันทุกที่บนหน้า · เวลาที่ลงประกาศใช้สีและรูปทรงคู่กัน: สี่เหลี่ยม = ไม่เกิน 12 เดือน วงกลม = 1–2 ปีก่อน ขีด = เกิน 2 ปี

## 11. ข้อจำกัด

- ประกาศมาจากเว็บที่ทีมวิจัยอ่านได้ ไม่ใช่ทั้งตลาด อำเภอที่ไม่มีประกาศไม่ได้แปลว่าไม่มีที่ดินขาย
- ประกาศบอกตามวันที่ลง ไม่มีใครยืนยันกับผู้ขายว่ายังขายอยู่ ${num(k.ages.y3)} จาก ${num(k.rows)} ประกาศลงไว้เกินสองปี
- ขนาด ราคา และหมุดเป็นคำของผู้ขาย ยังไม่ได้เทียบกับโฉนดหรือแผนที่กรมที่ดิน
- ประกาศอยู่ในหมวดที่ดินของเว็บต้นทาง บางแปลงอาจมีสิ่งปลูกสร้างติดมาด้วยโดยประกาศไม่ได้แยกราคา
- หน้านี้ไม่รู้ทางเข้าออก ภาระผูกพัน สีผังเมือง น้ำท่วม หรือการเวนคืนของแปลง
- ห้ามใช้ตัวเลขนี้แทนการประเมินราคา

## 12. สร้างข้อมูลใหม่

\`\`\`sh
${rebuild}
\`\`\`

ไฟล์ส่งออกของชีตวิจัยอยู่นอก repo (\`.cache/\` ไม่ commit) ตัวสร้างตรวจ SHA-256 ของไฟล์ส่งออกก่อนอ่าน และหยุดเมื่อราคาต่อตารางวาในชีตไม่เท่าราคา ÷ ขนาด หรืออำเภอไม่ตรงจังหวัด

## 13. นับการใช้หน้า

หน้าเว็บนับเป็นจำนวนรวมว่ามีการเปิดหน้า ค้นหา แชร์ หรือกดไปเว็บต้นทางกี่ครั้ง ไม่เก็บคำที่ค้น ชื่อ ที่อยู่ หรือสิ่งที่ระบุตัวคน · เงื่อนไขการใช้ข้อมูลอยู่ที่หน้า “เงื่อนไขการใช้ข้อมูล” ของ CityMETER
`;

const STATEMENT = `# Product Statement — CityMETER Dataset: ${D.nameEn}

> เดโมสาธารณะ ไม่ใช่ production · ตัวเลขทุกตัวมาจากข้อมูลที่อ่าน ${read1}

## 1. Highlight

ที่ดินประกาศขายแต่ละอำเภอ ขอราคาเท่าไรต่อตารางวา และแปลงขนาดใกล้กันที่อื่นขอเท่าไร · ${finding}

## 2. Who — ใครใช้ และต้องตัดสินใจเรื่องอะไร

- **ผู้ซื้อที่ดินทำบ้าน ร้าน หรือคลัง:** ราคาที่เห็นในประกาศแพงกว่าแปลงขนาดใกล้กันในอำเภอเดียวกันหรือไม่ ควรดูอำเภอไหนต่อ
- **เจ้าของที่ดินที่กำลังตั้งราคา:** คนอื่นขอเท่าไรสำหรับแปลงขนาดใกล้กัน และประกาศที่ค้างนานขอสูงกว่าประกาศใหม่ไหม
- **ทีมขยายสาขา ผู้พัฒนา และธนาคาร:** คัดอำเภอที่ควรส่งทีมไปดูก่อน แล้วเปิดประกาศต้นทาง

## 3. What — ให้อะไร

- ราคาที่ขอต่อตารางวาตามขนาดแปลง ของประเทศ จังหวัด และอำเภอ วางคู่กันพร้อมจำนวนประกาศ
- ${num(k.rows)} แปลงบนแผนที่ แต่ละแปลงบอกวันที่ลง ขนาด ราคา ถนนและสถานีใกล้หมุด และมีปุ่มไปหน้าประกาศ
- ${change}
- เรื่องที่ต้องตรวจก่อนวางมัดจำ ${checks.length} ข้อ พร้อมหน้าของกรมที่ดินและหน่วยงานที่เกี่ยวข้อง

## 4. Which — ทางเลือกที่ผู้ใช้มีอยู่แล้ว

เว็บประกาศให้ค้นทีละแปลง ราคาประเมินของกรมธนารักษ์เป็นฐานภาษีและค่าธรรมเนียม บริษัทประเมินให้มูลค่าของแปลงเดียว หน้านี้ให้ภาพเทียบระหว่างพื้นที่และขนาดแปลงก่อนไปถึงขั้นนั้น และส่งต่อไปเว็บประกาศเสมอ

## 5. How — วัดอย่างไร

ผู้ใช้เปิดหน้าประกาศต้นทาง แชร์หน้าของอำเภอ หรือค้นต่อหลังเห็นคำตอบแรก นับเป็นจำนวนรวม ไม่เก็บตัวบุคคล (Hypothesis: คนที่เทียบขนาดแปลงก่อน จะเปิดประกาศน้อยลงแต่ตรงขึ้น ยังไม่ได้ทดสอบ)

## 6. ข้อจำกัดที่ต้องพูดก่อนใช้

- ราคาที่ขอ ไม่ใช่ราคาซื้อขาย และไม่ใช่ราคาประเมิน
- ไม่ใช่ทุกแปลงที่ขายอยู่ จำนวนประกาศจึงไม่ใช่จำนวนที่ดินว่างหรืออุปทานทั้งหมด
- จุดเป็นจุดของผู้ขาย วงกลมเท่าขนาดแปลงไม่ใช่แนวเขต
- ไม่รู้ทางเข้าออก ภาระผูกพัน ผังเมือง น้ำท่วม และการเวนคืนของแปลง

## 7. ก้าวถัดไป (Recommendation)

- ตรวจซ้ำว่าหน้าประกาศยังเปิดอยู่ทุกรอบข้อมูล เริ่มจากประกาศที่ลงเกินสองปี
- ขอความร่วมมือเว็บประกาศเพื่อให้ข้อมูลใหม่กว่านี้ แล้วเพิ่มผังเมืองและแปลงที่ดินของกรมที่ดินเป็นบริบท
`;

setLanguage('en');
const LLMS = `# CityMETER · ${D.nameEn}

> What land listings ask per square wah (4 sq m), district by district in Thailand: median ${baht(stats.median)} THB, half between ${baht(stats.q1)} and ${baht(stats.q3)}, from ${num(stats.n)} listings in ${k.provinces} provinces (read ${dateText(meta.asOf)}; listed ${dateText(meta.dates[0])} to ${dateText(meta.dates[1])}). Asking prices, not market prices, transactions or valuations. A public demo, not production.

What one figure means:
- listing (ประกาศ) = ${meta.unit.row}.
- asking price per square wah = ${meta.unit.price}.
- median of an area = the middle asking price per square wah of its listings, from ONE listing up; always read it with its n. ${k.odd} listings outside the plausible range are shown and in no median.
- plot size = five bands, because small plots ask far more per square wah than large ones: ${raw.bands.map(b => `${b.en} ${baht(k.bands[b.id].median)} (${num(k.bands[b.id].n)})`).join('; ')}. Compare areas within one band.
- size for size = every listing's price against the median of its own band in the wider area; the middle of those ratios with a 90 % range; “cannot be told apart” when the range includes no difference.
- change = offers listed in ${halfEn(H.target)} against ${halfEn(H.base)}, same district and similar size: ${signed(like.change)}% (likely range ${signed(like.low)} to ${signed(like.high)}%, ${num(like.n)} listings). Older offers are those still showing: not a price history.
- point = the seller's own map point, checked only to lie in the named district (${num(k.pins.map_query)} are approximate). The dashed circle has the area of the plot; it is not its shape or boundary.
- road and station = straight-line distance from that point (OpenStreetMap; CityMETER · Transit): not frontage, not access.
- rights = ${meta.rights.en}

Do not infer demand, vacancy, the number of plots for sale, market prices or property values. No contact data, names, addresses, photographs or listing text are published.

- Page: ${live} (English: ?lang=en; one district: ?at=<province code>/D/<district code>; one listing: ?e=listing:<id>)
- Method: DATA_METHOD.md · Product statement: PRODUCT_STATEMENT.md
- Data: data/listings.json (meta, sites, bands, ages, pins, roads, stations, fields, rows), data/history.json, data/official.json, data/checklist.json
`;
setLanguage('th');

const sha = f => createHash('sha256').update(readFileSync(join(ROOT, f))).digest('hex');
const BRIEF = {
  schemaVersion: '1.4.0', documentType: 'product-brief', productId: pkg.name, productVersion: pkg.version, updatedOn: released, language: 'th-TH', languages: ['th', 'en'],
  productName: `CityMETER · ${D.nameEn}`, repository: D.repository, liveUrl: live, citymeterPagesUrl: `https://citymeter.pages.dev/${slug}/`, releaseTag: tag, delivery: {cacheTag: `?v=${tag}`}, shell: {name: 'citymeter-shell', version: shell},
  registry: {datasetId: meta.registryId, datasetGroup: meta.group, productDatasetId: null}, productStatement: 'PRODUCT_STATEMENT.md',
  job: 'ที่ดินประกาศขายแต่ละอำเภอ ขอราคาเท่าไรต่อตารางวา และแปลงขนาดใกล้กันที่อื่นขอเท่าไร — What do land listings ask per square wah, and what do plots of a similar size ask elsewhere?',
  measures: {default: 'price', price: {unit: 'THB per square wah (4 sq m)', rule: meta.unit.price, area: `median from 1 listing up with its n; dashed outline below ${PRICE_FEW_N}`, scale: 'LDS price, 41 samples'}, count: {unit: 'listings', scale: 'LDS count'}},
  comparison: {module: 'js/price-compare.js', rule: 'within one band of plot size; the middle ratio with a 90 % range; an inference, labelled so', sayFrom: SAY_MIN_N},
  change: {file: 'data/history.json', method: H.method, caution: H.notASeries}, scene: {family: 'ground', module: 'js/plots.js', circle: 'the area the listing states, drawn round the seller’s point; none for an approximate point'},
  firstScreen: {fixtures: {median: stats.median, q1: stats.q1, q3: stats.q3, priced: stats.n, offers: k.offers, provinces: k.provinces, districts: k.districts, highest: [top.code, top.s.median, top.s.n], lowest: [low.code, low.s.median, low.s.n]}},
  data: {asOf: meta.asOf, dates: meta.dates, show: meta.show, rights: meta.rights, refer: meta.refer, sources: used.map(s => ({name: s.name, url: s.url, offers: s.offers})), left: meta.left, limits: meta.limits, excluded: meta.excludedFields, counts: k,
    files: Object.fromEntries(['data/listings.json', 'data/history.json', 'data/official.json', 'data/checklist.json', 'data/area-index.json', 'data/provinces.geojson', 'data/build-report.json'].map(f => [f, sha(f)]))},
  areaContext: {measure: 'population', path: '../administrativearea/data/', note: 'context for the area, never a number of buyers'},
  openWork: ['re-open the listing pages every data round, the oldest first', 'zoning colours and the parcel map as context, when a source allows it'],
};

const out = {'README.md': README, 'DATA_METHOD.md': METHOD, 'PRODUCT_STATEMENT.md': STATEMENT, 'llms.txt': LLMS, 'handoff/product-brief.json': `${JSON.stringify(BRIEF, null, 2)}\n`};
const check = process.argv.includes('--check'), stale = [];
for (const [f, text] of Object.entries(out)) {
  if (/[ \t]+$/m.test(text)) throw new Error(`${f}: a trailing space`);
  if (/undefined|NaN|\[object/.test(text)) throw new Error(`${f}: ${text.match(/.{40}(undefined|NaN|\[object).{20}/)?.[0]}`);
  let now = ''; try { now = read(f); } catch { /* a new file */ }
  if (now !== text) { stale.push(f); if (!check) writeFileSync(join(ROOT, f), text); }
}
console.log(stale.length ? `${check ? 'out of step' : 'written'}: ${stale.join(', ')}` : 'documents in step with the data');
if (check && stale.length) process.exit(1);
