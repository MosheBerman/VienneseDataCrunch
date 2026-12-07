// Transport research layers and link review: the pure helpers in index.html
// (effective links, pin choice, review queue, links.json export), the
// people files each transport ships, and the builder script.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const links = JSON.parse(fs.readFileSync(path.join(ROOT, 'transports', 'links.json'), 'utf8'));
const YEAR_DIRS = {1938: 'data', 1939: 'data39', 1940: 'data40', 1941: 'data41', 1942: 'data42'};

function helpers(){
  const start = html.indexOf('// ---- transport research: pure helpers');
  const end = html.indexOf('// ---- 1938 Band 2 unreviewed preview layers');
  assert.ok(start > 0 && end > start, 'pure helper block found');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(start, end).replace('const TL_FILTERS', 'var TL_FILTERS'), ctx);
  return ctx;
}

// A small transport: no. 1 has one address seen in two years, no. 2 has
// two addresses, no. 3 none, and 4/4b share a printed number.
const DATA = {t: '9', people: [
  {n: 1, s: 'A', g: 'Anna', b: '1900-01-01', doc: '111', tier: 'one',
    a: [{st: 'Gasse', hn: '1', d: 'II', la: 48.2, lo: 16.3, r: [['1938:10', 'A, Anna', ''], ['1939:20', 'A, Anna', '']]}]},
  {n: 2, s: 'B', g: 'Ben', b: '1890-02-02', tier: 'several',
    a: [{st: 'Weg', hn: '2', d: 'III', la: 48.1, lo: 16.4, r: [['1938:11', 'B, Ben', 'Kfm.']]},
        {st: 'Platz', hn: '3', d: 'IX', la: 48.3, lo: 16.2, r: [['1940:12', 'B, Ben', '']]}]},
  {n: 3, s: 'C', g: 'Cilli', tier: 'none', a: []},
  {n: 4, s: 'D', g: 'Dora', tier: 'one', a: [{st: 'Ring', hn: '4', d: 'I', la: 48.0, lo: 16.0, r: [['1941:13', 'D, Dora', '']]}]},
  {n: 4, nx: 'b', s: 'E', g: 'Emil', tier: 'none', a: []},
]};
const FILE = {_about: 'x', transports: {'9': {label: 'Transport 9'}},
  links: {'1938:999': {t: '1', n: 5}}, none: {'9': [3]}};

test('effective links merge the file with local decisions', () => {
  const h = helpers();
  const idx = {'9': h.tlIndex('9', DATA)};
  assert.ok(idx['9'].byN['4b'], 'second person under one number keeps its own key');
  let eff = h.tlEffective(FILE, {}, idx);
  assert.equal(h.tlStatus('9', DATA.people[0], eff), 'likely');
  assert.equal(h.tlStatus('9', DATA.people[1], eff), 'several');
  assert.equal(h.tlStatus('9', DATA.people[2], eff), 'rejected', 'none list in the file counts');
  eff = h.tlEffective(FILE, {'9:2': {a: ['1940:12']}, '9:1': {none: true}, '9:3': null}, idx);
  assert.equal(h.tlStatus('9', DATA.people[1], eff), 'confirmed');
  assert.deepEqual(JSON.parse(JSON.stringify(eff.links['1940:12'])), {t: '9', n: 2, b: '1890-02-02'});
  assert.equal(h.tlStatus('9', DATA.people[0], eff), 'rejected');
  assert.equal(h.tlStatus('9', DATA.people[2], eff), 'nomatch', 'a cleared decision undoes the file\'s none');
  assert.ok(eff.links['1938:999'], 'other transports untouched');
  // Re-deciding replaces the earlier pick instead of adding to it.
  eff = h.tlEffective({links: {'1938:11': {t: '9', n: 2}}}, {'9:2': {a: ['1940:12']}}, idx);
  assert.equal(eff.links['1938:11'], undefined);
  assert.deepEqual(Object.keys(eff.byPerson), ['9:2']);
});

test('pins: solid for confirmed, hollow for one possible address, none otherwise', () => {
  const h = helpers();
  const ix = h.tlIndex('9', DATA);
  const eff = h.tlEffective({links: {'1938:11': {t: '9', n: 2}}}, {}, {'9': ix});
  const fc = h.tlFeatures('9', ix, eff);
  const byK = Object.fromEntries(fc.features.map(f => [f.properties.k, f]));
  assert.deepEqual(Object.keys(byK).sort(), ['1', '2', '4']);
  assert.equal(byK['2'].properties.c, 1, 'confirmed is solid');
  assert.deepEqual([...byK['2'].geometry.coordinates], [16.4, 48.1], 'pin at the confirmed address, not the first');
  assert.equal(byK['1'].properties.c, 0, 'likely is hollow');
});

test('review queue filters and counts', () => {
  const h = helpers();
  const ix = h.tlIndex('9', DATA);
  const eff = h.tlEffective({links: {'1938:10': {t: '9', n: 1}}}, {}, {'9': ix});
  const nums = f => h.tlQueue('9', ix, eff, f).map(p => h.tlNum(p));
  assert.deepEqual(nums('todo'), [2, 4]);
  assert.deepEqual(nums('several'), [2]);
  assert.deepEqual(nums('confirmed'), [1]);
  assert.equal(nums('all').length, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(h.tlCounts('9', ix, eff))), {confirmed: 1, rejected: 0, likely: 1, several: 1, nomatch: 2});
});

test('export keeps the file\'s other fields and sorts links and none', () => {
  const h = helpers();
  const ix = h.tlIndex('9', DATA);
  const eff = h.tlEffective(FILE, {'9:4b': {none: true}, '9:2': {a: ['1938:11']}}, {'9': ix});
  const out = h.tlExport(FILE, eff);
  assert.equal(out._about, 'x');
  assert.deepEqual(Object.keys(out.transports), ['9']);
  assert.deepEqual(Object.keys(out.links), ['1938:11', '1938:999']);
  assert.deepEqual(JSON.parse(JSON.stringify(out.none)), {'9': [3, '4b']});
});

test('every transport people file is well formed and holds its confirmed links', () => {
  for (const [tid, tr] of Object.entries(links.transports)){
    if (!tr.people) continue;
    const f = path.join(ROOT, tr.people);
    assert.ok(fs.existsSync(f), `${tr.people} exists`);
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.equal(d.t, tid, `${tr.people} is transport ${tid}`);
    assert.ok(d.people.length > 0);
    const seen = new Set();
    for (const p of d.people){
      const key = String(p.n) + (p.nx || '');
      assert.ok(Number.isInteger(p.n) && p.n > 0, `${tid}: list number ${p.n}`);
      assert.ok(!seen.has(key), `${tid}: ${key} listed once`); seen.add(key);
      const want = p.a.length === 0 ? 'none' : (p.a.length === 1 && !p.more ? 'one' : 'several');
      assert.equal(p.tier, want, `${tid}:${key} tier matches its addresses`);
      for (const g of p.a){
        assert.ok(typeof g.la === 'number' && typeof g.lo === 'number', `${tid}:${key} address has coordinates`);
        assert.ok(g.la > 48 && g.la < 48.4 && g.lo > 16.1 && g.lo < 16.7, `${tid}:${key} address is in Vienna`);
        for (const r of g.r) assert.match(r[0], /^19(38|39|40|41|42):\d+$/);
      }
    }
    for (const [k, l] of Object.entries(links.links)){
      if (String(l.t) !== tid) continue;
      const p = d.people.find(x => String(x.n) + (x.nx || '') === String(l.n));
      assert.ok(p, `${k} points at a person on transport ${tid}`);
      assert.ok(p.a.some(g => g.r.some(r => r[0] === k)), `${k} is among that person's addresses`);
    }
  }
});

test('the builder groups a person\'s records by address and folds in confirmed links', (t) => {
  const py = spawnSync('python3', ['--version']);
  if (py.status !== 0) { t.skip('python3 not available'); return; }
  const shard = path.join(ROOT, 'data', 'records', 'r0023.json');
  if (!fs.existsSync(shard) || !fs.existsSync(path.join(ROOT, 'data39', 'records', 'r0023.json'))) { t.skip('records shards not checked out'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-'));
  const csv = path.join(dir, 'c.csv');
  fs.writeFileSync(csv, 'list_no,page,doc_id,surname,given_names,birth_date,flags,tier,n_addresses,candidates\n' +
    '7,1,555,BERMANN,Josef,1897-01-15,,one address,1,"1938:23953 Bermann, Jossel | 1939:23409 Bermann, Jossel"\n' +
    '8,1,555,X,Y,,,no match,0,\n');
  const lf = path.join(dir, 'links.json');
  fs.writeFileSync(lf, JSON.stringify({links: {'1938:23000': {t: '9', n: 8}}}));
  const out = path.join(dir, 'people.json');
  const r = spawnSync('python3', [path.join(ROOT, 'pipeline', 'build_transport_people.py'), '--transport', '9',
    '--candidates', csv, '--out', out, '--links', lf, '--root', ROOT], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  const p7 = d.people.find(p => p.n === 7), p8 = d.people.find(p => p.n === 8);
  assert.equal(p7.tier, 'one');
  assert.equal(p7.a.length, 1, 'same flat in 1938 and 1939 is one address');
  assert.deepEqual(p7.a[0].r.map(x => x[0]), ['1938:23953', '1939:23409']);
  assert.equal(p7.a[0].st, 'Wallensteinstraße');
  assert.equal(p7.doc, '555');
  assert.equal(p8.tier, 'one', 'a confirmed link becomes an address even with no candidates');
  assert.equal(p8.a[0].r[0][0], '1938:23000');
});

test('the map has the settings rows, review panel, tap handling and both languages', () => {
  assert.ok(html.includes('<div id="tlRows"></div>'));
  assert.ok(html.includes('id="tlReview"'));
  assert.ok(html.includes("consider(ft, 'tl')"), 'research pins are tappable');
  const keys = new Set([...html.matchAll(/t\('(tl[A-Za-z_]+)'/g)].map(m => m[1]));
  for (const m of html.matchAll(/data-i18n(?:-aria)?="(tl[A-Za-z_]+)"/g)) keys.add(m[1]);
  keys.delete('tlSt_');
  for (const st of ['confirmed', 'likely', 'several', 'rejected', 'nomatch']) keys.add('tlSt_' + st);
  const de = html.indexOf('\nde: {');
  assert.ok(de > 0);
  for (const k of keys){
    const re = new RegExp('\\b' + k + ': "');
    assert.ok(re.test(html.slice(0, de)), `English string ${k}`);
    assert.ok(re.test(html.slice(de)), `German string ${k}`);
  }
});
