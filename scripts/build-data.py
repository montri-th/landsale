#!/usr/bin/env python3
"""
Build data/ of CityMETER · Land for Sale from the export of the research sheet. The export, the measured distances and the page checks stay in .cache/ and are
never committed; data/build-report.json names them by SHA-256.

  python3 -I scripts/build-data.py --offers .cache/offers.xlsx --offers-sha256 <hex> --read-on 2026-12-30 --access .cache/access.json \
      --states .cache/states.csv --official .cache/official.xlsx --checklist .cache/checklist.xlsx --family <checkout of montri-th/shophousesale> --out data

One row = one plot whose offer gives a price, a size and a map point (scripts/dataset.json says which sites and rules). Written:
  listings.json   meta · sites · bands of size · ages · roads · stations (id and names, from CityMETER · Transit beside --family) · fields · rows (lists, in the order of `fields`)
  official.json   the vacant-land price index of the Real Estate Information Center and the appraisal round of the Treasury Department, as they state them
  checklist.json  what a buyer checks before signing, with the office that answers and the source
  area-index.json · provinces.geojson · frames/  the family's outlines, copied
  freshness.json · build-report.json
"""
import argparse
import csv
import hashlib
import json
import re
import shutil
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from urllib.parse import unquote

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((ROOT / 'scripts/dataset.json').read_text(encoding='utf-8'))
FIELDS = ['id', 'province', 'district', 'sub', 'date', 'area', 'ask', 'per', 'site', 'key', 'pin', 'lat', 'lon', 'road', 'roadM', 'rail', 'railM', 'dupOf', 'odd']
GONE = {'removed', 'expired', 'sold', 'changed'}     # what an opened page said: gone, over, or another price now
HOUSE = re.compile('บ้านเดี่ยว|บ้านแฝด|ทาวน์โฮม|อาคารพาณิชย์|คอนโด|โกดัง')
NEAR_RAIL_M = 3000


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def table(path, tab):
    rows = openpyxl.load_workbook(path, read_only=True, data_only=True)[tab].iter_rows(values_only=True)
    head = [str(c) if c is not None else '' for c in next(rows)]
    return [dict(zip(head, r)) for r in rows if any(c not in (None, '') for c in r)]


def dump(path, obj):
    Path(path).write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


def months_before(iso, months):
    y, m, d = map(int, iso.split('-'))
    k = y * 12 + m - 1 - months
    y, m = divmod(k, 12)
    m += 1
    last = (date(y + (m == 12), m % 12 + 1, 1) - date(y, m, 1)).days
    return f'{y:04d}-{m:02d}-{min(d, last):02d}'


def link_key(row, site):
    """What the page needs to build the link of an offer: its number, or the whole address where the site has no numbered one.
    The sheet leaves the address of a Teedin108 offer out where its id already holds the number."""
    url = row['source_url']
    if not url:
        n = re.fullmatch(CONFIG['idPrefix'] + row['source'] + r'-(\d+)', row['listing_id'])
        if not n or not site['link']:
            sys.exit(f"{row['listing_id']}: no address")
        return n[1]
    m = re.fullmatch(re.escape(site['link']).replace(re.escape('{n}'), r'(\d+)'), url) if site['link'] else None
    return m[1] if m else url


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ('offers', 'offers-sha256', 'read-on', 'access', 'states', 'official', 'checklist', 'family'):
        ap.add_argument('--' + name, required=True)
    ap.add_argument('--out', default='data')
    args = ap.parse_args()
    if sha(args.offers) != args.offers_sha256:
        sys.exit('the export is not the one in the receipt: ' + sha(args.offers))
    out, family, cfg = Path(args.out), Path(args.family), CONFIG
    out.mkdir(parents=True, exist_ok=True)
    index = json.loads((family / 'data/area-index.json').read_text(encoding='utf-8'))
    code = {p['name']: p['id'] for p in index['provinces']}
    area_province = dict(zip(index['areas']['id'], index['areas']['province']))
    area_name = dict(zip(index['areas']['id'], index['areas']['name']))
    access = json.loads(Path(args.access).read_text(encoding='utf-8'))
    states = {r['row_id']: r['page_state'] for r in csv.DictReader(open(args.states, encoding='utf-8-sig'))}
    sites = [s for s in cfg['sites']]
    at_site = {s['id']: n for n, s in enumerate(sites)}
    pins = list(cfg['pins'])
    R = cfg['range']

    left, tally, rows, roads, stations, seen = Counter(), Counter(), [], [], [], {}
    road_at, station_at = {}, {}
    # the names of the stations, from the demo that keeps them
    station_names = {x['id']: (x['name'], x.get('nameEn', '')) for x in json.loads((Path(args.family).parent / 'transit/data/transit.json').read_text(encoding='utf-8'))['stations']}
    for r in table(args.offers, cfg['tab']):
        lid = r['listing_id']
        if not lid.startswith(cfg['idPrefix']):
            sys.exit(f'{lid}: not an offer of this sheet')
        if r['source'] in cfg['left']:
            left[r['source']] += 1
            continue
        if states.get(lid) in GONE:
            left[states[lid]] += 1
            continue
        words = unquote(r['source_url'] or '')
        if HOUSE.search(words) and 'ที่ดิน' not in words:                                       # a house in the land section
            left['building'] += 1
            continue
        if r['source'] not in at_site:
            sys.exit(f"{lid}: the site {r['source']!r} has no rule")
        d = str(r['district_code'])
        if area_province.get(d) != code.get(r['province_th']):
            sys.exit(f"{lid}: district {d} is not in {r['province_th']}")
        if area_name[d] != str(r['district_th']).removeprefix('เขต').removeprefix('อำเภอ'):
            tally['district written another way'] += 1
        area, ask = float(r['area_sqwah']), float(r['ask_thb'])
        per = ask / area
        if abs(per - float(r['thb_per_sqwah'])) > max(1.0, per * 0.002):
            sys.exit(f"{lid}: {r['thb_per_sqwah']} is not {ask} ÷ {area}")
        odd = not (R['area'][0] <= area <= R['area'][1] and R['ask'][0] <= ask <= R['ask'][1] and R['per'][0] <= per <= R['per'][1])
        near = access['plots'][lid]
        name = access['roads'][near['road']]
        k = road_at.setdefault(tuple(name), len(roads))
        if k == len(roads):
            roads.append(name)
        rail = near['rail'] if near['rail'] and near['rail'][1] <= NEAR_RAIL_M else None
        if rail and rail[0] not in station_at:
            station_at[rail[0]] = len(stations)
            if rail[0] not in station_names:
                sys.exit(f'{rail[0]}: no such station in CityMETER · Transit')
            stations.append([rail[0], *station_names[rail[0]]])
        lat, lon = round(float(r['lat']), 6), round(float(r['lon']), 6)
        same = (lat, lon, round(area, 1), round(ask))          # the same point, size and price: one plot offered twice
        site = sites[at_site[r['source']]]
        rows.append([lid, code[r['province_th']], d, r['subdistrict_th'] or '', str(r['listed_on'])[:10], int(area) if area == int(area) else round(area, 2), round(ask), round(per),
                     at_site[r['source']], link_key(r, site), pins.index(r['pin_basis']), lat, lon, k, near['m'],
                     station_at[rail[0]] if rail else -1, rail[1] if rail else None, seen.get(same, ''), 1 if odd else 0])
        seen.setdefault(same, lid)
    F = {f: n for n, f in enumerate(FIELDS)}
    rows.sort(key=lambda x: (x[F['date']], x[F['id']]), reverse=True)
    # of two offers of one plot the newest stands first; a repeat points to it
    first = {}
    for x in rows:
        same = (x[F['lat']], x[F['lon']], round(float(x[F['area']]), 1), x[F['ask']])
        x[F['dupOf']] = first.get(same, '')
        first.setdefault(same, x[F['id']])
    if len({x[0] for x in rows}) != len(rows):
        sys.exit('an id twice')

    y1, y2 = months_before(args.read_on, 12), months_before(args.read_on, 24)
    counted = [x for x in rows if not x[F['dupOf']]]
    fair = [x for x in counted if not x[F['odd']]]
    band = lambda a: next(b['id'] for b in cfg['bands'] if b['max'] is None or a <= b['max'])
    med = lambda v: (sorted(v)[len(v) // 2] if len(v) % 2 else round((sorted(v)[len(v) // 2 - 1] + sorted(v)[len(v) // 2]) / 2)) if v else None
    counts = {
        'sheetRows': len(rows) + sum(left.values()), 'left': dict(left), 'rows': len(rows), 'duplicates': len(rows) - len(counted), 'offers': len(counted), 'priced': len(fair), 'odd': len(counted) - len(fair),
        'provinces': len({x[1] for x in counted}), 'districts': len({x[2] for x in counted}),
        'ages': {'y1': sum(x[F['date']] >= y1 for x in counted), 'y2': sum(y2 <= x[F['date']] < y1 for x in counted), 'y3': sum(x[F['date']] < y2 for x in counted)},
        'bands': {b['id']: {'n': sum(band(x[F['area']]) == b['id'] for x in fair), 'median': med([x[F['per']] for x in fair if band(x[F['area']]) == b['id']])} for b in cfg['bands']},
        'pins': {p: sum(x[F['pin']] == n for x in counted) for n, p in enumerate(pins)},
        'median': med([x[F['per']] for x in fair]),
        'pagesOpened': len(states), 'pagesShowing': sum(v == 'open' for v in states.values()),
    }
    meta = {k: cfg[k] for k in ('dataset', 'datasetTh', 'registryId', 'group', 'offer')}
    meta.update({
        'asOf': args.read_on, 'ages': {'y1': y1, 'y2': y2}, 'dates': [min(x[F['date']] for x in rows), max(x[F['date']] for x in rows)],
        'unit': {'row': cfg['unitRow'], 'price': cfg['unitPrice']}, 'show': {'th': cfg['showTh'], 'en': cfg['showEn']}, 'rights': {'th': cfg['rightsTh'], 'en': cfg['rightsEn'], 'readOn': args.read_on},
        'point': {'th': cfg['pointTh'], 'en': cfg['pointEn']}, 'range': R, 'priceFewN': cfg['priceFewN'], 'roadNear': cfg['roadNear'], 'counts': counts, 'refer': cfg['refer'],
        'left': [{'id': k, 'name': v['name'], 'nameEn': v['nameEn'], 'rows': left[k], 'th': v['why'], 'en': v['whyEn']} for k, v in cfg['left'].items() if left[k]],
        'roads': 'OpenStreetMap: trunk, primary and secondary roads (© OpenStreetMap contributors, ODbL)', 'excludedFields': cfg['excludedFields'], 'limits': cfg['limits'],
        'frames': sorted({x[1] for x in rows}),
    })
    site_rows = [{'name': s['name'], **({'nameEn': s['nameEn']} if s.get('nameEn') else {}), 'url': s['url'], 'link': s['link'], 'offers': sum(x[F['site']] == n for x in counted)} for n, s in enumerate(sites)]
    dump(out / 'listings.json', {'meta': meta, 'sites': site_rows, 'bands': cfg['bands'], 'ages': cfg['ages'], 'pins': [{'id': k, **v} for k, v in cfg['pins'].items()],
                                 'roads': roads, 'stations': stations, 'fields': FIELDS, 'rows': rows})

    quarters = []
    for r in table(args.official, 'INDEX'):
        quarters.append([str(r['quarter']), float(r['index']), None if r['change_yoy_pct'] in (None, '') else float(r['change_yoy_pct']), str(r['published_on'])[:10], r['source_url']])
    rounds = [r for r in table(args.official, 'TREASURY')]
    appraisal = [{'round': str(r['round']).replace('–', '-'), 'province': code[r['province']], 'low': r['low_thb_per_sqwah'], 'high': r['high_thb_per_sqwah'], 'where': r['where_high'] or '',
                  'from': str(r['effective_from'])[:10], 'source': r['source_name'], 'url': r['source_url']} for r in rounds if r['province'] in code and not r['district'] and r['high_thb_per_sqwah']]
    dump(out / 'official.json', {
        'index': {'th': 'ดัชนีราคาที่ดินเปล่าก่อนการพัฒนา กรุงเทพฯ และปริมณฑล (ปี 2555 = 100)', 'en': 'Vacant-land price index before development, Bangkok and vicinities (2012 = 100)',
                  'source': 'ศูนย์ข้อมูลอสังหาริมทรัพย์ ธนาคารอาคารสงเคราะห์', 'sourceEn': 'Real Estate Information Center, Government Housing Bank', 'provinces': ['BKK', 'NBI', 'PTE', 'SPK', 'NPT', 'SKN'], 'rows': quarters},
        'appraisal': {'source': 'กรมธนารักษ์', 'sourceEn': 'Treasury Department', 'rows': appraisal}})
    checks = [{'th': r['check_th'], 'en': r['check_en'], 'where': r['where_to_check'], 'source': r['source_name'], 'url': r['source_url'], 'checked': str(r['checked_on'])[:10]}
              for r in table(args.checklist, 'CHECKLIST') if r['demo'] == 'landsale']
    dump(out / 'checklist.json', {'rows': checks})

    for f in ('area-index.json', 'provinces.geojson'):
        if (family / 'data' / f).resolve() != (out / f).resolve():
            shutil.copyfile(family / 'data' / f, out / f)
    (out / 'frames').mkdir(exist_ok=True)
    for p in index['provinces']:
        a, b = family / 'data/frames' / f"{p['id']}.json", out / 'frames' / f"{p['id']}.json"
        if a.is_file() and a.resolve() != b.resolve():
            shutil.copyfile(a, b)
    dump(out / 'build-report.json', {'asOf': args.read_on, 'offers': {'sha256': args.offers_sha256, 'rows': counts['sheetRows']}, 'inputs': {k: sha(getattr(args, k)) for k in ('access', 'states', 'official', 'checklist')},
                                     'counts': counts, 'tally': dict(tally)})
    print(json.dumps(counts, ensure_ascii=False), '·', len(roads), 'roads', len(stations), 'stations', len(quarters), 'quarters', len(appraisal), 'appraisal rows', len(checks), 'checks', dict(tally))


if __name__ == '__main__':
    main()
