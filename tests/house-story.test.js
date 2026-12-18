// Story of one house: the per-cell house files and the card's helpers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const DIR = path.join(ROOT, 'layers', 'houses');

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
function ctx(){
  const c = {};
  vm.runInNewContext('const HS_CELL = 200;' + ['hsCellKey', 'hsHnKey', 'hsDist', 'hsCellKeys', 'hsPick', 'hsTimeline', 'hsParseLink'].map(fnSource).join('\n') +
    'this.cell = hsCellKey; this.hn = hsHnKey; this.keys = hsCellKeys; this.pick = hsPick; this.tl = hsTimeline; this.link = hsParseLink;', c);
  return c;
}
const J = v => JSON.parse(JSON.stringify(v));

test('every house sits in the file its cell key names, with one entry per book year', () => {
  const c = ctx();
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.json'));
  assert.ok(files.length > 500, 'cells written');
  let n = 0;
  for (const f of files){
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    assert.deepEqual(d.years, ['1938', '1939', '1940', '1941', '1942']);
    for (const h of d.houses){
      assert.equal(c.cell(h[0], h[1]) + '.json', f);
      assert.equal(h[3].length, 5);
      for (const y of h[3]) if (y) for (const i of y[2]) assert.ok(i < h[2].length);
      n++;
    }
  }
  assert.ok(n > 1000);
});

test('house numbers compare by number and letter', () => {
  const c = ctx();
  assert.equal(c.hn('12'), '12');
  assert.equal(c.hn(' 7A'), '7a');
  assert.equal(c.hn('24B-26'), '24b');
  assert.equal(c.hn(''), '');
});

test('a point near a cell edge also reads the neighbouring cell', () => {
  const c = ctx();
  assert.equal(c.keys(48.2175, 16.3775).length, 1);
  assert.ok(c.keys(48.21501, 16.3775).length >= 2);
});

test('a tap picks the house with that number, not the nearer neighbour', () => {
  const c = ctx();
  const hs = [[48.2179, 16.3800, [], [['Haidgasse', '14', []]]], [48.21788, 16.37996, [], [['Haidgasse', '12', []]]]];
  assert.equal(c.pick(hs, 48.2179, 16.38, '12')[3][0][1], '12');
  assert.equal(c.pick(hs, 48.2179, 16.38, '99'), null);
});

test('the timeline says who is new, who is no longer listed, and when the street name changes', () => {
  const c = ctx();
  const h = [0, 0, [['A', ''], ['B', ''], ['C', '']],
    [['Ybbsstraße', '4', [0, 1]], null, ['Ybbsstraße', '4', [1, 2]], ['Neue Straße', '4', [1, 2]], ['Neue Straße', '4', [1]]]];
  const tl = J(c.tl(h, ['1938', '1939', '1940', '1941', '1942']));
  assert.equal(tl[0].first, true);
  assert.equal(tl[1].absent, true);
  assert.deepEqual(tl[2].added, [2]);
  assert.deepEqual(tl[2].gone, [0]);
  assert.equal(tl[3].renamed, 'Ybbsstraße');
  assert.deepEqual(tl[4].gone, [2]);
  assert.equal(tl[4].renamed, null);
});

test('a shared link carries the house and its number', () => {
  const c = ctx();
  assert.deepEqual(J(c.link('?exp=1&house=48.217863,16.379960,12')), {la: 48.217863, lo: 16.37996, hn: '12'});
  assert.deepEqual(J(c.link('?house=48.1,16.2,7%20A')), {la: 48.1, lo: 16.2, hn: '7 A'});
  assert.equal(c.link('?exp=1'), null);
});

test('Haidgasse 12, a Sammelwohnung, has a story in every book', () => {
  const c = ctx();
  const d = JSON.parse(fs.readFileSync(path.join(DIR, c.cell(48.217863, 16.37996) + '.json'), 'utf8'));
  const h = c.pick(d.houses, 48.217863, 16.37996, '12');
  assert.ok(h, 'found');
  assert.ok(h[3].every(Boolean), 'listed every year');
  assert.equal(h[3][0][0], 'Haidgasse');
});
