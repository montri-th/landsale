#!/usr/bin/env python3
"""
What offers of each half-year ask for a square wah → data/history.json.

  python3 -I scripts/build-history.py --priced .cache/priced.csv --index data/area-index.json --on 2026-12-30 --out data/history.json

`priced` holds every offer with a price, a size and a district from the sites whose terms were read and hold no ban (27,063 rows, no point needed): the day it was
listed, its district, its size and what it asks a square wah.

Two things are written, and they are not one series:
  medians  by the half-year an offer was listed, for the country and each province: n and the median. Offers of early 2023 on this list are the ones nobody took
           down by the end of 2026, so a row of medians is not a history of prices.
  like     how much less or more the newest offers ask than those listed in the first half of 2025, for plots of a like size in the same district: a least-squares
           fit of log(price per sq wah) on the district, a curve of log(size) and the half-year; the range holds 95 of 100 resamplings of the districts.
"""
import argparse
import csv
import json
import math
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

SIZE = (10, 2_000_000)          # sq wah
ASK = (100_000, 2_500_000_000)  # baht
PER = (190, 1_000_000)          # baht a sq wah
KNOTS = (25, 60, 100, 200, 400, 1200, 4000, 10000)
FROM, LEAST, LEAST_DISTRICTS, TIMES = '2025-01-01', 300, 5, 2000


def half(day):
    return f"{day[:4]}H{1 if int(day[5:7]) <= 6 else 2}"


def curve(area):
    x = np.log(area)
    return np.column_stack([x, *[np.maximum(0, x - math.log(k)) for k in KNOTS]])


def like(rows, target, base):
    """(change, low, high) of `target` against `base` in like-sized plots of the same district."""
    halves = sorted({r['half'] for r in rows} - {base})
    if target not in halves:
        return None
    y = np.log([r['per'] for r in rows])
    x = np.column_stack([np.column_stack([[r['half'] == h for r in rows] for h in halves]).astype(float), curve(np.array([r['area'] for r in rows]))])
    groups = defaultdict(list)
    for i, r in enumerate(rows):
        groups[r['district']].append(i)
    xx, xy = [], []
    for idx in groups.values():
        if len(idx) < 2:
            continue
        a, b = x[idx] - x[idx].mean(0), y[idx] - y[idx].mean()
        xx.append(a.T @ a)
        xy.append(a.T @ b)
    xx, xy, k = np.array(xx), np.array(xy), halves.index(target)
    fit = lambda w: np.linalg.lstsq(np.tensordot(w, xx, 1), w @ xy, rcond=None)[0][k]
    rng = np.random.default_rng(20261230)
    draws = np.sort([fit(np.bincount(rng.integers(0, len(xx), len(xx)), minlength=len(xx)).astype(float)) for _ in range(TIMES)])
    pct = lambda v: round((math.exp(v) - 1) * 100, 1)
    return pct(fit(np.ones(len(xx)))), pct(draws[int(TIMES * 0.025)]), pct(draws[int(TIMES * 0.975)])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ('priced', 'index', 'on', 'out'):
        ap.add_argument('--' + name, required=True)
    args = ap.parse_args()
    codes = {p['name']: p['id'] for p in json.loads(Path(args.index).read_text(encoding='utf-8'))['provinces']}
    rows, left = [], Counter()
    for r in csv.DictReader(open(args.priced, encoding='utf-8')):
        area, per = float(r['area_sqwah'] or 0), float(r['ask_thb_per_sqwah'] or 0)
        if not (SIZE[0] <= area <= SIZE[1] and PER[0] <= per <= PER[1] and ASK[0] <= area * per <= ASK[1]):
            left['outside the range rule'] += 1
        elif not r['listed_on'] or r['listed_on'] > args.on:
            left['no usable day'] += 1
        else:
            rows.append({'province': codes[r['province_th']], 'district': (r['province_th'], r['district_th']), 'area': area, 'per': per, 'half': half(r['listed_on']), 'day': r['listed_on']})
    halves = sorted({r['half'] for r in rows})
    target, base = halves[-1], half(FROM)
    out = {}
    for area in ('TH', *sorted(codes.values())):
        some = [r for r in rows if area in ('TH', r['province'])]
        if not some:
            continue
        by = defaultdict(list)
        for r in some:
            by[r['half']].append(r['per'])
        out[area] = {'medians': [[len(by[h]), round(float(np.median(by[h])))] if by[h] else [0, None] for h in halves]}
        near = [r for r in some if r['day'] >= FROM]
        if len(near) >= LEAST and len({r['district'] for r in near}) >= LEAST_DISTRICTS and min(len(by[target]), len(by[base])) >= 50:
            got = like(near, target, base)
            if got:
                out[area]['like'] = {'n': len(near), 'change': got[0], 'low': got[1], 'high': got[2]}
    json.dump({'meta': {'asOf': args.on, 'rows': len(rows), 'left': dict(left), 'halves': halves, 'target': target, 'base': base,
                        'method': 'log(price per sq wah) on district, a curve of log(size) and the half-year listed; offers listed since ' + FROM
                                  + f'; range = 95 of 100 of {TIMES} resamplings of the districts; given from {LEAST} offers in {LEAST_DISTRICTS} districts',
                        'notASeries': 'offers of an earlier half-year are those still showing when read: their medians are not a history of prices'},
               'areas': out}, open(args.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(len(rows), dict(left), halves, 'TH', out['TH'], 'BKK', out['BKK'].get('like'), 'provinces with a comparison', [(k, v['like']['change'], v['like']['low'], v['like']['high'], v['like']['n']) for k, v in out.items() if 'like' in v])


if __name__ == '__main__':
    main()
