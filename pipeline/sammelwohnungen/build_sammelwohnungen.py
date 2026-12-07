#!/usr/bin/env python3
"""Build layers/sammelwohnungen.geojson from sammelwohnungen.csv.

Each CSV row is one documented statement that a house held Sammelwohnungen
(flats Jews were forced into, 1939-42) or an Alterswohngemeinschaft (shared
flat for older Jews). Rows for the same house are merged into one point that
lists every source.

Points are placed from the project's own directory data: the median position
of the house's exact-match records across the 1938-42 books. A house the
books never list exactly is placed between its nearest listed neighbours of
the same parity on the same street (marked "interpolated").

Usage (from the repo root):  python3 pipeline/sammelwohnungen/build_sammelwohnungen.py
"""
import csv
import glob
import json
import os
import re
import statistics
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
YEAR_DIRS = ['data', 'data39', 'data40', 'data41', 'data42']
OUT = os.path.join(ROOT, 'layers', 'sammelwohnungen.geojson')
PLZ = {'I': '1010', 'II': '1020', 'IX': '1090', 'XX': '1200'}


def house_index():
    idx = defaultdict(list)
    for y in YEAR_DIRS:
        for f in glob.glob(os.path.join(ROOT, y, 'records', '*.json')):
            with open(f, encoding='utf-8') as fh:
                for r in json.load(fh).values():
                    if r.get('m') == 'exact' and r.get('st') and r.get('hn') and r.get('la'):
                        idx[(r['st'], r['hn'], r['d'])].append((r['la'], r['lo']))
    return idx


def num(hn):
    m = re.match(r'(\d+)', hn or '')
    return int(m.group(1)) if m else None


def place(idx, st, hn, d):
    pts = idx.get((st, hn, d))
    if pts:
        return (statistics.median(p[0] for p in pts), statistics.median(p[1] for p in pts)), 'directory'
    n = num(hn)
    same = []
    for (s, h, dd), v in idx.items():
        k = num(h)
        if s == st and dd == d and k is not None and k % 2 == n % 2 and k != n:
            same.append((k, statistics.median(p[0] for p in v), statistics.median(p[1] for p in v)))
    lo = max((x for x in same if x[0] < n), default=None)
    hi = min((x for x in same if x[0] > n), default=None)
    if lo and hi:
        t = (n - lo[0]) / (hi[0] - lo[0])
        return (lo[1] + t * (hi[1] - lo[1]), lo[2] + t * (hi[2] - lo[2])), 'interpolated'
    near = lo or hi
    if near:
        return (near[1], near[2]), 'interpolated'
    raise SystemExit('cannot place %s %s, %s' % (st, hn, d))


def main():
    with open(os.path.join(HERE, 'sources.json'), encoding='utf-8') as fh:
        sources = json.load(fh)
    houses = {}
    with open(os.path.join(HERE, 'sammelwohnungen.csv'), encoding='utf-8') as fh:
        for row in csv.DictReader(fh):
            key = (row['street'], row['hn'], row['district'])
            h = houses.setdefault(key, {'kinds': set(), 'notes': []})
            h['kinds'].add(row['kind'])
            src = sources[row['source']]
            ref_en, ref_de = src['en'], src['de']
            if row['page']:
                ref_en += ' Page %s.' % row['page']
                ref_de += ' Seite %s.' % row['page']
            h['notes'].append({'en': row['note_en'], 'de': row['note_de'],
                               'src': ref_en, 'src_de': ref_de,
                               'url': row['url'] or src.get('url', ''),
                               'short': src['short']})
    idx = house_index()
    feats = []
    for (st, hn, d), h in sorted(houses.items()):
        (la, lo), how = place(idx, st, hn, d)
        kind = 'sw' if 'sw' in h['kinds'] else 'awg'
        addr = '%s %s, %s Wien' % (st, hn, PLZ.get(d, ''))
        feats.append({'type': 'Feature',
                      'geometry': {'type': 'Point', 'coordinates': [round(lo, 6), round(la, 6)]},
                      'properties': {
                          'name': '%s %s' % (st, hn), 'addr': addr, 'd': d,
                          'kind': kind, 'basis': 'documented', 'pos': how,
                          'notes': h['notes']}})
    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump({'type': 'FeatureCollection', 'features': feats}, fh, ensure_ascii=False, separators=(',', ':'))
        fh.write('\n')
    print('%d houses -> %s' % (len(feats), os.path.relpath(OUT, ROOT)))
    for f in feats:
        p = f['properties']
        print('  %-30s %-4s %-3s %-12s %s' % (p['name'], p['d'], p['kind'], p['pos'], ', '.join(n['short'] for n in p['notes'])))


if __name__ == '__main__':
    main()
