#!/usr/bin/env python3
"""Build a transport's people.json for the map's research layer and review mode.

Input is a candidates CSV made by matching a transcribed deportation list
against the Lehmann directory (columns: list_no, page, [doc_id], surname,
given_names, birth_date, flags, tier, n_addresses, candidates). The
candidates column holds "<year>:<lineid> <text>" entries joined by " | ".

Each candidate record is looked up in the year's records shards, and the
records are grouped by address (street, house number, district), so a
person found at the same flat in 1938 and 1939 has one address with two
records. The tier is recomputed from the number of addresses:
one -> "one", more -> "several", none -> "none".

Rows the list itself strikes through (a flags note that starts
"scan_note:struck through on the list") are left out: those people were
taken off the list and replaced, so the map must not show them as
deported. They stay in the transcription CSV.

Nothing here confirms a link. Confirmed links live in transports/links.json
and are written by the review mode on the map.

Usage (from the repo root):
  python3 pipeline/build_transport_people.py --transport 2 \
      --candidates transport-02-candidates.csv \
      --out transports/transport-02-kielce-1941-02-19/people.json \
      [--manifest transports/.../manifest.json]   # page -> Arolsen doc id
      [--links transports/links.json]              # confirmed links to fold in
"""
import argparse
import csv
import json
import os
import re
import sys

YEAR_DIRS = {'1938': 'data', '1939': 'data39', '1940': 'data40', '1941': 'data41', '1942': 'data42'}
CAND_RE = re.compile(r'(?:^|\|)\s*(\d{4}):(\d+)\s')
MAX_ADDRESSES = 40  # very common names (e.g. 135 Josef Bergers) are capped
STRUCK_RE = re.compile(r'(?:^|;)\s*scan_note:struck through on the list')
M_RANK = {'exact': 0, 'registry': 1, 'fuzzy_number': 2, 'fuzzy_street': 3}


class Records:
    def __init__(self, root):
        self.root = root
        self.cache = {}

    def get(self, year, lineid):
        d = YEAR_DIRS.get(year)
        if not d:
            return None
        shard = 'r%04d.json' % (int(lineid) // 1000)
        path = os.path.join(self.root, d, 'records', shard)
        if path not in self.cache:
            try:
                with open(path, encoding='utf-8') as f:
                    self.cache[path] = json.load(f)
            except FileNotFoundError:
                self.cache[path] = {}
        return self.cache[path].get(str(lineid))


def parse_keys(cell):
    return [(y, int(i)) for y, i in CAND_RE.findall(cell or '')]


def group_addresses(keys, records):
    groups = {}
    order = []
    for year, lineid in keys:
        r = records.get(year, lineid)
        if not r:
            continue
        gk = ((r.get('st') or '').strip(), (r.get('hn') or '').strip(), (r.get('d') or '').strip())
        if gk not in groups:
            groups[gk] = {'st': gk[0], 'hn': gk[1], 'd': gk[2], 'r': [], '_best': None}
            order.append(gk)
        g = groups[gk]
        name = (r.get('s') or '') + (', ' + r['g'] if r.get('g') else '')
        g['r'].append(['%s:%d' % (year, lineid), name, r.get('o') or ''])
        if r.get('la') is not None and r.get('lo') is not None:
            rank = M_RANK.get(r.get('m'), 9)
            if g['_best'] is None or rank < g['_best'][0]:
                g['_best'] = (rank, round(r['la'], 6), round(r['lo'], 6), r.get('m') or '')
    out = []
    for gk in order:
        g = groups[gk]
        best = g.pop('_best')
        if best:
            g['la'], g['lo'], g['m'] = best[1], best[2], best[3]
        g['r'].sort(key=lambda x: x[0])
        out.append(g)
    return out


def tier_of(addresses):
    return 'none' if not addresses else ('one' if len(addresses) == 1 else 'several')


def build(rows, records, transport, page_docs=None, links=None):
    # Records already confirmed in links.json join that person's candidates,
    # so a confirmed link always has an address (and a pin) even when the
    # automatic matcher missed it, e.g. on a misread OCR surname.
    linked = {}
    for key, l in ((links or {}).get('links') or {}).items():
        if str(l.get('t')) == str(transport):
            y, i = key.split(':')
            linked.setdefault(int(l['n']), []).append((y, int(i)))
    people = []
    for row in rows:
        n_raw = (row.get('list_no') or '').strip()
        m = re.match(r'^(\d+)([a-z]?)$', n_raw)
        if not m:
            continue
        if STRUCK_RE.search(row.get('flags') or ''):
            continue
        keys = parse_keys(row.get('candidates'))
        if not m.group(2):
            keys += [k for k in linked.get(int(m.group(1)), []) if k not in keys]
        addrs = group_addresses(keys, records)
        more = max(0, len(addrs) - MAX_ADDRESSES)
        page = int(row['page']) if (row.get('page') or '').strip().isdigit() else None
        doc = (row.get('doc_id') or '').strip() or (page_docs or {}).get(page, '')
        p = {
            'n': int(m.group(1)),
            's': (row.get('surname') or '').strip(),
            'g': (row.get('given_names') or '').strip(),
            'b': (row.get('birth_date') or '').strip(),
            'tier': tier_of(addrs),
            'a': addrs[:MAX_ADDRESSES],
        }
        if m.group(2):
            p['nx'] = m.group(2)  # second person under the same printed number
        if page:
            p['p'] = page
        if doc:
            p['doc'] = doc
        if (row.get('flags') or '').strip():
            p['f'] = row['flags'].strip()
        if more:
            p['more'] = more
        people.append(p)
    return {'t': str(transport), 'people': people}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--transport', required=True)
    ap.add_argument('--candidates', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--manifest', help='transport manifest.json with pages[].page/doc_id')
    ap.add_argument('--links', default='transports/links.json', help='confirmed links to fold in')
    ap.add_argument('--root', default='.', help='repo root holding the data*/records shards')
    a = ap.parse_args(argv)
    page_docs = {}
    if a.manifest:
        with open(a.manifest, encoding='utf-8') as f:
            for pg in json.load(f).get('pages', []):
                page_docs[int(pg['page'])] = str(pg['doc_id'])
    with open(a.candidates, newline='', encoding='utf-8') as f:
        rows = list(csv.DictReader(f))
    links = None
    if a.links and os.path.exists(a.links):
        with open(a.links, encoding='utf-8') as f:
            links = json.load(f)
    out = build(rows, Records(a.root), a.transport, page_docs, links)
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    tiers = {}
    for p in out['people']:
        tiers[p['tier']] = tiers.get(p['tier'], 0) + 1
    missing = sum(1 for p in out['people'] for g in p['a'] if 'la' not in g)
    print('%s: %d people %s; addresses without coordinates: %d' % (a.out, len(out['people']), tiers, missing))


if __name__ == '__main__':
    sys.exit(main())
