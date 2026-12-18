#!/usr/bin/env python3
"""Build layers/names-sara-israel.json: directory entries whose given names
include the word "Sara" or "Israel", per book year, grouped by address.

From January 1939 a Nazi decree made Jews whose first names were not on an
approved list add "Sara" or "Israel". The directory prints what it printed:
some people simply had these names, and the books do not show everyone the
decree covered. The layer shows the printed names only and makes no claim
about who was Jewish.

Usage: python3 pipeline/names/build_sara_israel.py
"""
import glob
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
YEARS = {'1938': 'data', '1939': 'data39', '1940': 'data40', '1941': 'data41', '1942': 'data42'}
WORD = re.compile(r'\b(Sara|Israel)\b')


def main():
    out = {'note': 'Directory entries whose given names include the word Sara or Israel, grouped by address. '
                   'What the book printed; not a count of who was Jewish.', 'years': {}}
    for year, d in YEARS.items():
        houses = {}
        n = 0
        for f in sorted(glob.glob(str(ROOT / d / 'records' / '*.json'))):
            for rid, r in json.load(open(f, encoding='utf-8')).items():
                g = r.get('g') or ''
                if not WORD.search(g) or r.get('la') is None or r.get('lo') is None:
                    continue
                n += 1
                key = (round(r['la'], 5), round(r['lo'], 5))
                h = houses.setdefault(key, {'la': key[0], 'lo': key[1], 'st': r.get('st') or '', 'hn': r.get('hn') or '',
                                            'd': r.get('d') or '', 'p': []})
                h['p'].append([r.get('s') or '', g, r.get('o') or ''])
        rows = sorted(houses.values(), key=lambda h: (-len(h['p']), h['st'], h['hn']))
        out['years'][year] = {'people': n, 'houses': [[h['la'], h['lo'], h['st'], h['hn'], h['d'], h['p']] for h in rows]}
        print(year, n, 'people at', len(rows), 'addresses')
    dest = ROOT / 'layers' / 'names-sara-israel.json'
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('wrote', dest, dest.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
