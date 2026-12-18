// Names printed with "Sara" or "Israel": per-year addresses from the books.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'names-sara-israel.json'), 'utf8'));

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

test('the file has every book year, and its counts add up', () => {
  assert.deepEqual(Object.keys(data.years).sort(), ['1938', '1939', '1940', '1941', '1942']);
  for (const [y, yd] of Object.entries(data.years)){
    const n = yd.houses.reduce((a, h) => a + h[5].length, 0);
    assert.equal(n, yd.people, y + ' people count');
    for (const h of yd.houses){
      assert.equal(typeof h[0], 'number'); assert.equal(typeof h[1], 'number');
      for (const p of h[5]) assert.match(p[1], /\b(Sara|Israel)\b/, y + ' given names hold the word');
    }
  }
  assert.ok(data.years['1940'].people > data.years['1938'].people * 5, '1940 is the year the names show');
});

test('the year picker value picks that year, and a missing year is empty', () => {
  const ctx = {};
  vm.runInNewContext(fnSource('nmYearData') + fnSource('nmCollect') + 'this.y = nmYearData; this.c = nmCollect;', ctx);
  assert.equal(ctx.y(data, '1940').people, data.years['1940'].people);
  assert.equal(ctx.y(data, '1938b2').people, data.years['1938'].people);
  assert.equal(ctx.y(data, '1950').people, 0);
  const fc = ctx.c(data.years['1940']);
  assert.equal(fc.features.length, data.years['1940'].houses.length);
  assert.equal(fc.features[0].properties.n, data.years['1940'].houses[0][5].length);
});

test('the layer is an experiment in the Nazi-era section, worded as what the book printed', () => {
  const panel = html.slice(html.indexOf('data-group="nazi"'), html.indexOf('</details>', html.indexOf('data-group="nazi"')));
  assert.match(panel, /data-stage="exp"><input type="checkbox" id="setNames">/);
  for (const k of ['setNamesT', 'setNamesD', 'nmHead', 'nmOne', 'nmYear', 'nmNote'])
    assert.equal(html.split('\n  ' + k + ': "').length - 1, 2, k + ' in EN and DE');
  assert.match(html, /a name alone does not show who was Jewish/);
  assert.match(fnSource('nmWanted'), /isExpRow\('setNames'\) \|\| !showExp\(\)/);
});
