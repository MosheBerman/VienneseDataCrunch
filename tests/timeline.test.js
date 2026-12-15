// Deportations over time: an experimental layer that steps through the
// transport lists in date order.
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
  // A stand-in for tlFeatures: one pin for each person who has a coordinate.
  const stub = 'function tlFeatures(t, ix){ return {type: "FeatureCollection", features: ix.people.filter(p => p.la != null)' +
    '.map(p => ({type: "Feature", geometry: {type: "Point", coordinates: [p.lo, p.la]}, properties: {t: String(t), k: String(p.n), c: 0}}))}; }';
  vm.runInNewContext([stub, fnSource('tsOrder'), fnSource('tsCollect'), fnSource('tsStats'),
    'this.tsOrder = tsOrder; this.tsCollect = tsCollect; this.tsStats = tsStats;'].join('\n'), ctx);
  return ctx;
}

const TR = {transports: {
  '2': {date: '1941-02-19', people: 'b.json'},
  '1': {date: '1941-02-15', people: 'a.json'},
  '10': {date: '1941-02-19', people: 'c.json'},
  '9': {date: '1941-01-01'},
}};
const IDX = {
  '1': {people: [{n: 1, la: 48.2, lo: 16.3}, {n: 2}]},
  '2': {people: [{n: 1, la: 48.21, lo: 16.31}, {n: 2, la: 48.22, lo: 16.32}, {n: 3}]},
  '10': {people: [{n: 1}]},
};

test('transports go in date order, ties by number, and only those with a list', () => {
  const c = load();
  assert.deepEqual(Array.from(c.tsOrder(TR)), ['1', '2', '10']);
  assert.deepEqual(Array.from(c.tsOrder({})), []);
});

test('every pin carries its transport\'s place in that order', () => {
  const c = load();
  const fc = c.tsCollect(['1', '2', '10'], IDX, {});
  assert.equal(fc.features.length, 3);
  assert.equal(JSON.stringify(fc.features.map(f => [f.properties.t, f.properties.i])), JSON.stringify([['1', 0], ['2', 1], ['2', 1]]));
  assert.equal(c.tsCollect(['1', '2'], {'1': IDX['1']}, {}).features.length, 1, 'a list not yet loaded adds nothing');
});

test('the counts cover the current transport and everyone listed so far', () => {
  const c = load();
  const order = ['1', '2', '10'];
  assert.deepEqual({...c.tsStats(order, IDX, {}, 0)}, {total: 2, listed: 2, pinned: 1, n: 1});
  assert.deepEqual({...c.tsStats(order, IDX, {}, 1)}, {total: 5, listed: 3, pinned: 2, n: 2});
  assert.deepEqual({...c.tsStats(order, IDX, {}, 2)}, {total: 6, listed: 1, pinned: 0, n: 3});
});

test('the layer row is an experiment, with its bar and strings in both languages', () => {
  assert.match(html, /<div class="setrow" data-stage="exp"><input type="checkbox" id="setTime">/);
  assert.match(html, /<div id="timeBar" hidden/);
  assert.match(html, /<input type="range" id="tsRange"/);
  for (const k of ['setTimeT', 'setTimeD', 'tsName', 'tsSub', 'tsKeyNow', 'tsKeyPast', 'tsAlert', 'tsPlayAria', 'tsStopAria']){
    assert.equal((html.match(new RegExp('\\n  ' + k + ': "')) || []).length, 1, k + ' in EN');
    assert.equal(html.split('\n  ' + k + ': "').length - 1, 2, k + ' in EN and DE');
  }
});

test('the layer stays off while experiments are hidden', () => {
  const src = fnSource('tsWanted');
  assert.match(src, /isExpRow\('setTime'\) \|\| !showExp\(\)/);
});

test('switching languages keeps the Experiment badges', () => {
  const src = fnSource('applyI18n');
  assert.match(src, /placeExpRows\(\)/);
});

test('moving the slider reads its value before the bar is redrawn', () => {
  const i = html.indexOf("$('tsRange').addEventListener('input'");
  const body = html.slice(i, html.indexOf('});', i));
  assert.ok(body.indexOf('e.target.value') < body.indexOf('tsStop()'), 'value read first');
});
