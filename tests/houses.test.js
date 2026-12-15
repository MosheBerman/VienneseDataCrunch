// Deportees per house: an experimental layer grouping transport-list pins
// by address.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function fnSource(name){
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' defined');
  let depth = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++){
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return html.slice(i, k + 1);
  }
  throw new Error('unbalanced ' + name);
}

function load(){
  const ctx = {};
  const stubs = [
    'function tlNum(p){ return p.n; }',
    'function tlPinAddress(t, p){ return p.a || null; }',
    'function tlStatus(t, p){ return p.ok ? "confirmed" : "likely"; }',
  ].join('\n');
  vm.runInNewContext([stubs, fnSource('hpGroups'), fnSource('hpCollect'),
    'this.hpGroups = hpGroups; this.hpCollect = hpCollect;'].join('\n'), ctx);
  return ctx;
}

const A = {st: 'Wallensteinstraße', hn: '62', la: 48.2301, lo: 16.3702};
const B = {st: 'Taborstraße', hn: '10', la: 48.2190, lo: 16.3800};
const IDX = {
  '1': {people: [{n: 1, a: A}, {n: 2, a: B, ok: true}, {n: 3}]},
  '2': {people: [{n: 1, a: {...A, la: 48.230100001}}, {n: 2, a: {...B, la: null}}]},
};

test('people with the same pinned address share one house, biggest first', () => {
  const c = load();
  const g = c.hpGroups(['1', '2'], IDX, {});
  assert.equal(g.length, 2);
  assert.equal(g[0].g.st, 'Wallensteinstraße');
  assert.equal(JSON.stringify(g[0].people), JSON.stringify([{t: '1', k: '1', c: 0}, {t: '2', k: '1', c: 0}]));
  assert.equal(JSON.stringify(g[1].people), JSON.stringify([{t: '1', k: '2', c: 1}]));
});

test('each circle carries its count and confirmed count', () => {
  const c = load();
  const fc = c.hpCollect(c.hpGroups(['1', '2'], IDX, {}));
  assert.equal(JSON.stringify(fc.features.map(f => f.properties)), JSON.stringify([{h: 0, n: 2, c: 0}, {h: 1, n: 1, c: 1}]));
  assert.equal(JSON.stringify(fc.features[1].geometry.coordinates), JSON.stringify([16.38, 48.219]));
});

test('the layer row is an experiment with strings in both languages', () => {
  assert.match(html, /<div class="setrow" data-stage="exp"><input type="checkbox" id="setHouses">/);
  for (const k of ['setHousesT', 'setHousesD', 'hpHead', 'hpOne', 'hpNote', 'hpMore', 'hpTr'])
    assert.equal(html.split('\n  ' + k + ': "').length - 1, 2, k + ' in EN and DE');
  assert.match(fnSource('hpWanted'), /isExpRow\('setHouses'\) \|\| !showExp\(\)/);
});
