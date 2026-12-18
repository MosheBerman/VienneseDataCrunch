#!/usr/bin/env python3
"""Build layers/houses/: who the directory lists at each house, 1938-1942.

For "Story of one house" (experimental). Each book year's records are
grouped by house: the same house number at (nearly) the same map point.
Houses are then joined across years when the house number matches and the
points lie within JOIN_M metres. Only records placed at their own address
are used (exact or cross-year house matches); records placed by fuzzy
street, district or alphabet fallbacks would put people in the wrong house.

People are matched across years by spelling only (surname and first given
name, umlauts folded; a surname one letter off, two for long names, with a
matching given name or initial counts as the same person). A bigger change reads as
one person leaving and another arriving, so the app words it as "listed" and
"no longer listed".

Output: layers/houses/<la>_<lo>.json, one file per 0.005 degree cell:
  {"v": 1, "years": [...], "houses": [[la, lo, [[s, g], ...],
     [[st, hn, [name index, ...]] or null per year]], ...]}
"""
import glob, json, math, os, re, sys, unicodedata
from collections import defaultdict, Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
YEARS = [('1938', 'data'), ('1939', 'data39'), ('1940', 'data40'), ('1941', 'data41'), ('1942', 'data42')]
KEEP = {'exact', 'xyear_house'}
JOIN_M = 25.0
CELL = 200  # 1 / 0.005 degree


def fold(s):
    s = (s or '').lower().replace('ß', 'ss')
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z]', '', s)


def hn_key(hn):
    m = re.match(r'\s*(\d+)\s*([a-zA-Z]?)', hn or '')
    return (m.group(1) + m.group(2).lower()) if m else None


def person_key(s, g):
    g1 = (g or '').split()
    return fold(s) + '|' + (fold(g1[0]) if g1 else '')


def lev(a, b, lim):
    if abs(len(a) - len(b)) > lim:
        return lim + 1
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        if min(cur) > lim:
            return lim + 1
        prev = cur
    return prev[-1]


def close_name(pk, idx, taken):
    """An earlier spelling of the same person at this house: a given name
    that matches (or is its initial, or one letter off) and a surname one
    letter off (two for long names), so
    the book's small spelling changes (Svoboda, Swoboda) don't read as one
    person leaving and another arriving."""
    s, g = pk.split('|')
    lim = 2 if len(s) >= 8 else 1
    if len(s) < 4:
        return None
    for k, i in idx.items():
        if i in taken:
            continue
        s2, g2 = k.split('|')
        if g != g2 and not ((len(g) == 1 or len(g2) == 1) and g[:1] == g2[:1]) and not (g and g2 and lev(g, g2, 1) <= 1):
            continue
        if s2 == s or lev(s, s2, lim) <= lim:
            return i
    return None


def dist_m(a, b):
    return math.hypot((a[0] - b[0]) * 111320.0, (a[1] - b[1]) * 111320.0 * math.cos(math.radians(a[0])))


def year_houses(d):
    """Records of one book year grouped by (house number, point)."""
    by = {}
    for fn in sorted(glob.glob(os.path.join(ROOT, d, 'records', 'r*.json'))):
        for r in json.load(open(fn, encoding='utf-8')).values():
            if r.get('m') not in KEEP or r.get('la') is None or r.get('lo') is None:
                continue
            hk = hn_key(r.get('hn'))
            if not hk or not (r.get('s') or '').strip():
                continue
            k = (hk, round(float(r['la']), 5), round(float(r['lo']), 5))
            h = by.get(k)
            if h is None:
                h = by[k] = {'hk': hk, 'pt': (float(r['la']), float(r['lo'])), 'st': Counter(), 'hn': Counter(), 'd': Counter(), 'people': {}}
            h['st'][r.get('st') or ''] += 1
            if r.get('d'):
                h['d'][r['d']] += 1
            h['hn'][(r.get('hn') or '').strip()] += 1
            pk = person_key(r.get('s'), r.get('g'))
            if pk not in h['people']:
                h['people'][pk] = (r.get('s') or '').strip(), (r.get('g') or '').strip()
    return merge_close(list(by.values()))


def merge_close(groups, within=15.0):
    """One house per number: groups of one year with the same house number
    a few metres apart (rounding, or two geocodes of one house) are merged."""
    out, grid = [], defaultdict(list)
    for g in sorted(groups, key=lambda h: -len(h['people'])):
        key = (g['hk'], int(g['pt'][0] * 2000), int(g['pt'][1] * 2000))
        hit = None
        for dla in (-1, 0, 1):
            for dlo in (-1, 0, 1):
                for i in grid.get((key[0], key[1] + dla, key[2] + dlo), ()):
                    if dist_m(g['pt'], out[i]['pt']) <= within:
                        hit = i
                        break
                if hit is not None:
                    break
            if hit is not None:
                break
        if hit is None:
            grid[key].append(len(out))
            out.append(g)
        else:
            h = out[hit]
            h['st'].update(g['st'])
            h['hn'].update(g['hn'])
            h['d'].update(g['d'])
            for pk, v in g['people'].items():
                h['people'].setdefault(pk, v)
    return out


def build():
    houses = []  # {'pt', 'hk', 'years': {y: yh}}
    grid = defaultdict(list)  # (hk, cell) -> house indexes

    def gkey(hk, pt):
        return hk, int(pt[0] * 2000), int(pt[1] * 2000)  # ~55 m x ~37 m cells

    for y, d in YEARS:
        yhs = year_houses(d)
        print(y, len(yhs), 'houses', file=sys.stderr)
        for yh in sorted(yhs, key=lambda h: -len(h['people'])):
            hk, pt = yh['hk'], yh['pt']
            best, bd = None, JOIN_M
            g = gkey(hk, pt)
            for dla in (-1, 0, 1):
                for dlo in (-1, 0, 1):
                    for i in grid.get((hk, g[1] + dla, g[2] + dlo), ()):
                        h = houses[i]
                        if y in h['years']:
                            continue
                        dd = dist_m(pt, h['pt'])
                        if dd <= bd:
                            best, bd = i, dd
            if best is None:
                best = len(houses)
                houses.append({'pt': pt, 'hk': hk, 'years': {}})
                grid[g].append(best)
            houses[best]['years'][y] = yh
    return houses


def write(houses, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for f in glob.glob(os.path.join(out_dir, '*.json')):
        os.remove(f)
    cells = defaultdict(list)
    ys = [y for y, _ in YEARS]
    for h in houses:
        names, idx = [], {}
        per = []
        for y in ys:
            yh = h['years'].get(y)
            if not yh:
                per.append(None)
                continue
            ids = []
            for pk, (s, g) in sorted(yh['people'].items(), key=lambda kv: (kv[1][0].lower(), kv[1][1].lower())):
                if pk not in idx:
                    near = close_name(pk, idx, set(ids))
                    if near is not None:
                        idx[pk] = near
                    else:
                        idx[pk] = len(names)
                        names.append([s, g])
                if idx[pk] not in ids:
                    ids.append(idx[pk])
            per.append([yh['st'].most_common(1)[0][0], yh['hn'].most_common(1)[0][0], ids])
        la, lo = round(h['pt'][0], 6), round(h['pt'][1], 6)
        cells[(math.floor(la * CELL), math.floor(lo * CELL))].append([la, lo, names, per])
    total = 0
    for (a, b), hs in cells.items():
        p = os.path.join(out_dir, '%d_%d.json' % (a, b))
        with open(p, 'w', encoding='utf-8') as fh:
            json.dump({'v': 1, 'years': ys, 'houses': hs}, fh, ensure_ascii=False, separators=(',', ':'))
        total += os.path.getsize(p)
    print(len(houses), 'houses in', len(cells), 'files,', total, 'bytes', file=sys.stderr)


def renames():
    """Printed name -> today's name, from layers/renames.geojson: the Nazi-era
    name (old) and the name before it (pre) both lead to today's (new)."""
    out = {}
    gj = json.load(open(os.path.join(ROOT, 'layers', 'renames.geojson'), encoding='utf-8'))
    for f in gj['features']:
        p = f['properties']
        for k in ('old', 'pre'):
            if p.get(k) and p.get('new') and p[k] != p['new']:
                out[p[k]] = p['new']
    return out


def write_today(houses, path):
    """layers/today-addresses.json for "Today's address, then": every house
    under today's street name (the printed name, or the name it has today
    when the renames table knows one), with the names the books printed.
      {"v": 1, "streets": [[today, [printed, ...], [[hn, la, lo, district], ...]], ...]}"""
    ren = renames()
    ys = [y for y, _ in YEARS]
    streets = {}
    for h in houses:
        printed = [h['years'][y]['st'].most_common(1)[0][0] for y in ys if y in h['years']]
        printed = [p for p in printed if p]
        if not printed:
            continue
        today = next((ren[p] for p in printed if p in ren), None) or Counter(printed).most_common(1)[0][0]
        last = h['years'][[y for y in ys if y in h['years']][-1]]
        d = Counter()
        for yh in h['years'].values():
            d.update(yh['d'])
        s = streets.setdefault(today, {'printed': Counter(), 'houses': []})
        s['printed'].update(p for p in printed if p != today)
        s['houses'].append([last['hn'].most_common(1)[0][0], round(h['pt'][0], 6), round(h['pt'][1], 6),
                            d.most_common(1)[0][0] if d else ''])
    def num(hn):
        m = re.match(r'\s*(\d+)', hn)
        return (int(m.group(1)) if m else 0, hn)
    out = [[k, [p for p, _ in v['printed'].most_common()], sorted(v['houses'], key=lambda e: num(e[0]))]
           for k, v in sorted(streets.items())]
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump({'v': 1, 'streets': out}, fh, ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'streets,', os.path.getsize(path), 'bytes', file=sys.stderr)


if __name__ == '__main__':
    hs = build()
    write(hs, os.path.join(ROOT, 'layers', 'houses'))
    write_today(hs, os.path.join(ROOT, 'layers', 'today-addresses.json'))
