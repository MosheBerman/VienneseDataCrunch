#!/usr/bin/env python3
"""Build the district border layers (layers/districts-1938.geojson and
layers/districts-1939.geojson) from the encoded outlines in this folder.

Sources (both CC BY 4.0):
  districts1920.enc  Vienna's 21 districts as drawn 1920 to October 1938, from
                     TU Wien's "Historical administrative boundaries of Vienna"
                     dataset (Zenodo record 5428983), simplified to ~3 m.
  penzing_today.enc, donaustadt_today.enc
                     Today's districts 14 and 22, from Stadt Wien's district
                     boundaries (Stadt Wien - data.wien.gv.at), simplified.

Encoding: EPSG:31256 coordinates as base36 integers, first point absolute,
then deltas. districts1920.enc holds "N:ring|ring;N:ring..." in decimetres;
the two single-district files hold one ring each (Penzing in decimetres,
Donaustadt in whole metres).

The 1939-42 layout is an approximation built from these: in October 1938 part
of XIII became XIV Penzing, the old XIV and XV merged into XV Fünfhaus, and
Stadlau, Aspern and Essling left XXI for the new XXII Groß-Enzersdorf (Kagran
and Hirschstetten stayed in XXI until 1954). Today's Penzing stands in for the
new XIV. For the XXI/XXII line, the part of old XXI inside today's Donaustadt
is split by the directory itself: every 50 m cell goes to the district that
most of its nearest exact-match addresses in the 1939-42 books carry. The towns added
around the edge in 1938 (and districts XXIII-XXVI) are not drawn, except for
the part of today's Penzing that lies outside the 1920 city.

Run:  python3 pipeline/districts/build_districts.py   (needs shapely, pyproj)
"""
import glob
import json
import os

from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import MultiPolygon, Point, Polygon, box, mapping
import warnings
from shapely.ops import polylabel, transform, unary_union
warnings.filterwarnings("ignore", category=DeprecationWarning)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'layers')
TO_WGS = Transformer.from_crs(31256, 4326, always_xy=True).transform

ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII',
         'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII']
NAMES_1920 = {1: 'Innere Stadt', 2: 'Leopoldstadt', 3: 'Landstraße', 4: 'Wieden',
              5: 'Margareten', 6: 'Mariahilf', 7: 'Neubau', 8: 'Josefstadt',
              9: 'Alsergrund', 10: 'Favoriten', 11: 'Simmering', 12: 'Meidling',
              13: 'Hietzing', 14: 'Rudolfsheim', 15: 'Fünfhaus', 16: 'Ottakring',
              17: 'Hernals', 18: 'Währing', 19: 'Döbling', 20: 'Brigittenau',
              21: 'Floridsdorf'}
NAMES_1939 = {**NAMES_1920, 14: 'Penzing', 15: 'Fünfhaus', 22: 'Groß-Enzersdorf'}
CREDIT_1920 = 'TU Wien, Historical administrative boundaries of Vienna (CC BY 4.0)'
CREDIT_TODAY = 'Stadt Wien – data.wien.gv.at (CC BY 4.0)'
MIN_PART = 20000  # m²: slivers left by cutting old outlines with modern ones


def ring(tok, scale):
    v = [int(x, 36) for x in tok.split(',')]
    x, y = v[0], v[1]
    pts = [(x / scale, y / scale)]
    for i in range(2, len(v), 2):
        x += v[i]
        y += v[i + 1]
        pts.append((x / scale, y / scale))
    return pts


def read(name):
    with open(os.path.join(HERE, name)) as fh:
        return fh.read().strip()


def load_1920():
    out = {}
    for part in read('districts1920.enc').split(';'):
        k, rest = part.split(':', 1)
        rings = [ring(r, 10) for r in rest.split('|')]
        out[int(k)] = Polygon(rings[0], rings[1:]).buffer(0)
    return out


def clean(g):
    """Drop slivers, keep real parts (Floridsdorf has islands)."""
    g = g.buffer(0)
    parts = list(g.geoms) if hasattr(g, 'geoms') else [g]
    parts = [p for p in parts if isinstance(p, Polygon) and p.area >= MIN_PART]
    if not parts:
        raise ValueError('district vanished')
    return parts[0] if len(parts) == 1 else MultiPolygon(parts)


def directory_votes():
    """Exact-match XXI/XXII addresses from the 1939-42 books, in EPSG:31256."""
    to_gk = Transformer.from_crs(4326, 31256, always_xy=True).transform
    root = os.path.join(HERE, '..', '..')
    votes = {}
    for yr in ('data39', 'data40', 'data41', 'data42'):
        for shard in glob.glob(os.path.join(root, yr, 'records', 'r*.json')):
            with open(shard) as fh:
                for r in json.load(fh).values():
                    if r.get('d') in ('XXI', 'XXII') and r.get('la') and r.get('m') in ('exact', 'xyear_house'):
                        xy = to_gk(r['lo'], r['la'])
                        key = (round(xy[0]), round(xy[1]))
                        v = votes.setdefault(key, [0, 0])
                        v[r['d'] == 'XXII'] += 1
    return votes


def split_xxi(area, votes, cell=50, k=12):
    """Cells of area whose k nearest voting addresses mostly say XXII."""
    keys = [p for p in votes if area.buffer(200).contains(Point(p))]
    tree = STRtree([Point(p) for p in keys])
    x0, y0, x1, y1 = area.bounds
    cells = []
    y = y0
    while y < y1:
        x = x0
        while x < x1:
            c = box(x, y, x + cell, y + cell)
            if c.intersects(area):
                ctr = c.centroid
                near = tree.query_nearest(ctr, all_matches=False, max_distance=3000)
                # query_nearest gives one; take k by distance instead
                idx = tree.query(ctr.buffer(1500))
                idx = sorted(idx, key=lambda i: ctr.distance(Point(keys[i])))[:k] if len(idx) else near
                xxi = sum(votes[keys[i]][0] for i in idx)
                xxii = sum(votes[keys[i]][1] for i in idx)
                if xxii > xxi:
                    cells.append(c)
            x += cell
        y += cell
    g = unary_union(cells).intersection(area)
    # smooth the stair-steps a little, then keep within area
    return g.buffer(60).buffer(-60).simplify(15).intersection(area)


def build_1939(d20):
    penzing = Polygon(ring(read('penzing_today.enc'), 10)).buffer(0)
    donau = Polygon(ring(read('donaustadt_today.enc'), 1)).buffer(0)
    out = {k: v for k, v in d20.items() if k not in (13, 14, 15, 21)}
    others = unary_union(list(out.values()))
    # Penzing loses anything a neighbour outside XIII-XV already holds.
    pen = clean(penzing.difference(others))
    out[13] = clean(d20[13].difference(pen))
    out[14] = pen
    out[15] = clean(unary_union([d20[14], d20[15]]).difference(pen))
    xxii = split_xxi(d20[21].intersection(donau), directory_votes())
    out[21] = clean(d20[21].difference(xxii))
    out[22] = clean(xxii)
    return out


def rnd(obj):
    if isinstance(obj, float):
        return round(obj, 6)
    if isinstance(obj, (list, tuple)):
        return [rnd(x) for x in obj]
    if isinstance(obj, dict):
        return {k: rnd(v) for k, v in obj.items()}
    return obj


def label_point(g):
    big = max(g.geoms, key=lambda p: p.area) if hasattr(g, 'geoms') else g
    return polylabel(big, tolerance=5)


def feature_collection(districts, names, approx, period, note):
    feats = []
    for n in sorted(districts):
        g = districts[n]
        src = CREDIT_1920
        if approx and n in (13, 14, 15, 21, 22):
            src = CREDIT_1920 + '; ' + CREDIT_TODAY
        props = {'n': n, 'roman': ROMAN[n], 'name': names[n], 'period': period,
                 'approx': approx and n in (13, 14, 15, 21, 22), 'src': src}
        feats.append({'type': 'Feature', 'properties': props,
                      'geometry': rnd(mapping(transform(TO_WGS, g)))})
        lp = transform(TO_WGS, label_point(g))
        feats.append({'type': 'Feature', 'properties': dict(props, label=1),
                      'geometry': {'type': 'Point', 'coordinates': rnd([lp.x, lp.y])}})
    return {'type': 'FeatureCollection', 'name': 'districts-' + period,
            'note': note, 'features': feats}


def main():
    d20 = load_1920()
    assert sorted(d20) == list(range(1, 22)), sorted(d20)
    d39 = build_1939(d20)
    assert sorted(d39) == list(range(1, 23)), sorted(d39)
    # The new layout must not overlap itself.
    keys = sorted(d39)
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            ov = d39[a].intersection(d39[b]).area
            assert ov < 5000, (a, b, ov)
    sets = [
        ('districts-1938.geojson', feature_collection(
            d20, NAMES_1920, False, '1920-1938',
            'Vienna\'s 21 districts as drawn from 1920 to 14 October 1938. ' + CREDIT_1920 + '.')),
        ('districts-1939.geojson', feature_collection(
            d39, NAMES_1939, True, '1938-1954',
            'Approximate: districts I-XXII after the October 1938 expansion, within the old city '
            '(plus today\'s Penzing); the XXI/XXII line follows the 1939-42 directory addresses. The towns added in 1938 and districts XXIII-XXVI are not drawn. '
            + CREDIT_1920 + '; ' + CREDIT_TODAY + '.')),
    ]
    for name, fc in sets:
        path = os.path.join(OUT, name)
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(fc, fh, ensure_ascii=False, separators=(',', ':'))
        print(name, len(fc['features']), 'features', os.path.getsize(path), 'bytes')
    for n in (13, 14, 15, 21, 22):
        print(ROMAN[n], NAMES_1939[n], round(d39[n].area / 1e6, 2), 'km²')


if __name__ == '__main__':
    main()
