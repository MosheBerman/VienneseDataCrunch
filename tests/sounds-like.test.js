// Sounds-like search: Daitch–Mokotoff codes and the name index.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function src(name){
  const i = html.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' defined');
  let depth = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++){
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return html.slice(i, k + 1);
  }
  throw new Error('unbalanced ' + name);
}
function rules(){
  const i = html.indexOf('const DM_RULES = ');
  const j = html.indexOf('.sort((a, b) => b[0].length - a[0].length);', i);
  const k = html.indexOf('// All codes', j);
  return html.slice(i, k);
}
const c = {};
vm.runInNewContext(rules() + ['dmCodes', 'dmIndex', 'dmHead', 'dmMatches'].map(src).join('\n') +
  'this.codes = dmCodes; this.index = dmIndex; this.matches = dmMatches;', c);
const share = (a, b) => c.codes(a).some(x => c.codes(b).includes(x));

test('codes are six digits', () => {
  for (const w of ['Bermann', 'Lehrhaupt', 'Schwarz', 'Kohn', 'Moskowitz', 'Ö']) for (const x of c.codes(w)) assert.match(x, /^\d{6}$/);
  assert.deepEqual(Array.from(c.codes('')), []);
  assert.deepEqual(Array.from(c.codes('Berman')), ['796600']);
});

test('spellings of one name share a code', () => {
  for (const [a, b] of [['Bermann', 'Berman'], ['Bermann', 'Bärmann'], ['Schwarz', 'Szwarc'], ['Schwarz', 'Schwartz'],
    ['Kohn', 'Cohn'], ['Weiss', 'Weisz'], ['Weiß', 'Vajs'], ['Lehrhaupt', 'Lerhaupt'], ['Lehrhaupt', 'Lehrhaubt'],
    ['Moskowitz', 'Moskovic'], ['Becker', 'Bäcker']])
    assert.ok(share(a, b), a + ' ~ ' + b);
});

test('different names do not', () => {
  for (const [a, b] of [['Bermann', 'Weiss'], ['Kohn', 'Schwarz'], ['Lehrhaupt', 'Berman']])
    assert.ok(!share(a, b), a + ' !~ ' + b);
});

test('on the 1938 index, Bermann finds Berman, and only name keys', () => {
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'search.idx.json'), 'utf8'));
  const fields = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'search.fields.json'), 'utf8'));
  const m = c.index(Object.keys(idx), fields);
  const got = c.matches('bermann', m);
  assert.ok(got.includes('berman'), 'berman found');
  assert.ok(!got.includes('bermann'), 'the word itself is left out');
  for (const k of got) assert.ok(fields[k] & 1, k + ' is a name');
  assert.ok(c.matches('kohn', m).includes('cohn'));
  assert.ok(!c.matches('kohn', m).includes('chaim'), 'a German Ch does not start like K');
  assert.ok(c.matches('szwarc', m).includes('schwarz'));
  assert.ok(c.matches('schwarz', m).length > 0);
});
