// Today's address, then: the address list and its search.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'today-addresses.json'), 'utf8'));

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
  vm.runInNewContext(['hsHnKey', 'tdFold', 'tdParse', 'tdKeys', 'tdSearch'].map(fnSource).join('\n') +
    'this.fold = tdFold; this.parse = tdParse; this.keys = tdKeys; this.search = tdSearch;', c);
  return c;
}
const J = v => JSON.parse(JSON.stringify(v));

test('the list has streets with houses that have points', () => {
  assert.ok(data.streets.length > 2000);
  for (const s of data.streets.slice(0, 200)){
    assert.equal(typeof s[0], 'string');
    assert.ok(Array.isArray(s[1]));
    for (const e of s[2]){ assert.equal(typeof e[1], 'number'); assert.equal(typeof e[2], 'number'); }
  }
});

test('typed addresses fold the way the book and today spell them', () => {
  const c = ctx();
  assert.equal(c.fold('Rembrandtstraße'), 'rembrandtstrasse');
  assert.equal(c.fold('Rembrandtstr.'), 'rembrandtstrasse');
  assert.equal(c.fold('Haidg.'), 'haidgasse');
  assert.deepEqual(J(c.parse('Haidgasse 12')), {street: 'haidgasse', hn: '12'});
  assert.deepEqual(J(c.parse('haidgasse, 7a')), {street: 'haidgasse', hn: '7a'});
  assert.deepEqual(J(c.parse('Haidgasse')), {street: 'haidgasse', hn: ''});
});

test('an address today finds its house', () => {
  const c = ctx();
  const keys = c.keys(data);
  const r = J(c.search(data, keys, 'Haidgasse 12', 8));
  assert.ok(r.length >= 1);
  assert.equal(r[0].today, 'Haidgasse');
  assert.equal(r[0].hn, '12');
  assert.equal(r[0].printed, null);
});

test('a street the Nazis renamed is found under today’s name, with the printed name', () => {
  const c = ctx();
  const keys = c.keys(data);
  const today = data.streets.find(s => s[0] === 'Julius-Tandler-Platz');
  assert.ok(today, 'Julius-Tandler-Platz listed');
  assert.ok(today[1].includes('Althanplatz'), 'printed as Althanplatz');
  const r = J(c.search(data, keys, 'Althanplatz', 8));
  assert.ok(r.length >= 1);
  assert.equal(r[0].today, 'Julius-Tandler-Platz');
  assert.match(r[0].printed, /Althanplatz/);
});

test('short or unknown input finds nothing', () => {
  const c = ctx();
  const keys = c.keys(data);
  assert.deepEqual(J(c.search(data, keys, 'ha', 8)), []);
  assert.deepEqual(J(c.search(data, keys, 'Qqqqxyz 3', 8)), []);
});

test('a list that has not changed is not drawn again, so a tap in flight lands', () => {
  const src = fnSource('tdRender');
  assert.match(src, /if \(box\._html === html\) return;/);
});
