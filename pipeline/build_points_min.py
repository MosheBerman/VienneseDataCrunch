#!/usr/bin/env python3
"""Build the small first-load pin files from each year's points.geojson.

points.geojson stays the source of truth. The map opens from two smaller
files built from it, in the same feature order:

  <year>/points.min.json      what the map draws: one entry per pin
      {"v":1, "n":N, "scale":10000000,
       "lo":[...], "la":[...],   coordinates as integers, degrees * scale
       "q":[...],                pin tier
       "qc":[...],               tier counts, 3 per pin, flattened
       "ir":[...]}               indexes of pins with the inferred-street flag
  <year>/points.members.json  who lives at each pin, loaded after the map shows
      {"v":1, "n":N, "m":[[first, gap, gap, ...], ...]}
      member ids keep their order, stored as the first id then the
      difference from the previous id (ids are almost always ascending)

Run from the repo root after anything rewrites a points.geojson:

  python3 pipeline/build_points_min.py            # every production year
  python3 pipeline/build_points_min.py data40     # one year

tests/first-load.test.js fails if these files don't match points.geojson.
Output is deterministic, so running it twice changes nothing.
"""
import json
import os
import sys

YEAR_DIRS = ['data', 'data39', 'data40', 'data41', 'data42']
SCALE = 10_000_000  # 1e-7 degrees, about 1 cm
KNOWN_PROPS = {'m', 'q', 'qc', 'ir'}


def dump(obj):
    return json.dumps(obj, separators=(',', ':'), ensure_ascii=False)


def build(gj):
    feats = gj['features']
    lo, la, q, qc, ir, members = [], [], [], [], [], []
    for i, f in enumerate(feats):
        x, y = f['geometry']['coordinates'][:2]
        p = f['properties']
        extra = set(p) - KNOWN_PROPS
        if extra:
            # A new pin property would be lost in the small files: add it here
            # and in featuresFromMin() in index.html first.
            raise ValueError(f'feature {i}: unknown properties {sorted(extra)}')
        lo.append(round(x * SCALE))
        la.append(round(y * SCALE))
        q.append(p['q'])
        if len(p['qc']) != 3:
            raise ValueError(f'feature {i}: qc must have 3 counts, got {p["qc"]}')
        qc.extend(p['qc'])
        if p.get('ir'):
            ir.append(i)
        m = p['m']
        members.append([m[0]] + [m[k] - m[k - 1] for k in range(1, len(m))] if m else [])
    n = len(feats)
    pins = {'v': 1, 'n': n, 'scale': SCALE, 'lo': lo, 'la': la, 'q': q, 'qc': qc, 'ir': ir}
    mem = {'v': 1, 'n': n, 'm': members}
    return pins, mem


def write_for_dir(ydir):
    with open(os.path.join(ydir, 'points.geojson'), encoding='utf-8') as f:
        gj = json.load(f)
    pins, mem = build(gj)
    for name, obj in (('points.min.json', pins), ('points.members.json', mem)):
        with open(os.path.join(ydir, name), 'w', encoding='utf-8') as f:
            f.write(dump(obj))
    print(f'{ydir}: {pins["n"]} pins -> points.min.json, points.members.json')


def main(argv):
    dirs = argv or YEAR_DIRS
    for d in dirs:
        write_for_dir(d)


if __name__ == '__main__':
    main(sys.argv[1:])
