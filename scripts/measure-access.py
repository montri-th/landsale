#!/usr/bin/env python3
"""
What stands near each plot offered for sale → .cache/access.json (never published by itself).

  python3 -I scripts/measure-access.py --offers .cache/offers.xlsx --roads .cache/main_roads.geojsonseq --transit ../transit/data/transit.json --out .cache/access.json

`roads` is made from the national OpenStreetMap extract (ODbL) with osmium-tool:
  osmium tags-filter thailand.osm.pbf w/highway=trunk,trunk_link,primary,primary_link,secondary,secondary_link,tertiary -o main_roads.osm.pbf
  osmium export main_roads.osm.pbf -f geojsonseq -o main_roads.geojsonseq

A main road is a trunk, primary or secondary road of OpenStreetMap (its slip roads left out); lines are read every 40 metres. Distances are straight lines
from the seller's own pin, which nobody has checked: they say how near the pin stands to a road, never that the plot fronts it.
"""
import argparse
import json

import numpy as np
import openpyxl
from scipy.spatial import cKDTree

MAIN = {'trunk', 'primary', 'secondary'}
NEAR_RAIL_M = 3000


def sphere(points):
    p = np.radians(np.asarray(points, float))
    return np.c_[np.cos(p[:, 1]) * np.cos(p[:, 0]), np.cos(p[:, 1]) * np.sin(p[:, 0]), np.sin(p[:, 1])] * 6371008.8


def every(line, step=40):
    line = np.asarray(line, float)
    out = [line[0]]
    for a, b in zip(line[:-1], line[1:]):
        d = np.hypot((b[0] - a[0]) * 111320 * np.cos(np.radians(a[1])), (b[1] - a[1]) * 110574)
        n = int(d // step) + 1
        out.extend(a + (b - a) * np.linspace(0, 1, n + 1)[1:, None])
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ('offers', 'roads', 'transit', 'out'):
        ap.add_argument('--' + name, required=True)
    args = ap.parse_args()
    rows = openpyxl.load_workbook(args.offers, read_only=True)['LAND'].iter_rows(values_only=True)
    head = next(rows)
    offers = [r for r in (dict(zip(head, r)) for r in rows) if r['listing_id']]
    at = sphere([(r['lon'], r['lat']) for r in offers])

    points, owner, roads = [], [], []
    for raw in open(args.roads, encoding='utf-8'):
        raw = raw.strip('\x1e\n ')
        if not raw:
            continue
        f = json.loads(raw)
        tags = f['properties']
        if tags.get('highway') not in MAIN or f['geometry']['type'] != 'LineString':
            continue
        dots = every(f['geometry']['coordinates'])
        points.extend(dots)
        owner.extend([len(roads)] * len(dots))
        roads.append([tags['highway'], tags.get('name:th') or tags.get('name') or '', tags.get('ref') or '', tags.get('name:en') or ''])
    metres, nearest = cKDTree(sphere(points)).query(at)

    stations = [s for s in json.load(open(args.transit, encoding='utf-8'))['stations'] if s['status'] in ('operating', 'construction')]
    rail = {}
    for status in ('operating', 'construction'):
        some = [s for s in stations if s['status'] == status]
        d, i = cKDTree(sphere([(s['lng'], s['lat']) for s in some])).query(at)
        rail[status] = [(some[k]['id'], round(float(m))) if m <= NEAR_RAIL_M else None for m, k in zip(d, i)]

    used = {}
    out = {'roads': [], 'plots': {}}
    for n, r in enumerate(offers):
        road = tuple(roads[owner[nearest[n]]])
        if road not in used:
            used[road] = len(used)
            out['roads'].append(list(road))
        out['plots'][r['listing_id']] = {'road': used[road], 'm': round(float(metres[n])), 'rail': rail['operating'][n], 'coming': rail['construction'][n]}
    json.dump(out, open(args.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(len(offers), 'plots ·', len(out['roads']), 'roads named · median', round(float(np.median(metres))), 'm · within 50 m', int((metres <= 50).sum()), '· within 200 m', int((metres <= 200).sum()))


if __name__ == '__main__':
    main()
