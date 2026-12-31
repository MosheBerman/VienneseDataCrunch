// Transports 6, 7 and 8 (Vienna to Łódź, Oct 1941): each people file holds
// the people on the final list. People struck through on a list were
// taken off it and must not show anywhere as deported.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const links = JSON.parse(fs.readFileSync(path.join(ROOT, 'transports', 'links.json'), 'utf8'));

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
// Minimal CSV reader for the transcription (quoted fields, doubled quotes).
function readCsv(text){
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++){
    const ch = text[i];
    if (q){
      if (ch === '"' && text[i + 1] === '"'){ f += '"'; i++; }
      else if (ch === '"') q = false;
      else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === ','){ row.push(f); f = ''; }
    else if (ch === '\n'){ row.push(f); rows.push(row); row = []; f = ''; }
    else if (ch !== '\r') f += ch;
  }
  if (f || row.length){ row.push(f); rows.push(row); }
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}
const STRUCK = /(^|;)\s*scan_note:struck through on the list/;
const numOf = p => String(p.n) + (p.nx || '');

const CASES = [
  {t: '6', date: '1941-10-15', rows: 1011, struck: 11, total: 1000, tiers: {one: 211, several: 328, none: 461},
    swapped: {'35c': 'ANDACHT', '260b': 'WENGER', '1000b': 'FEIGL'}, gone: ['35', '35b', '260', '1000']},
  {t: '7', date: '1941-10-19', rows: 1005, struck: 6, total: 999, tiers: {one: 189, several: 308, none: 502},
    swapped: {'282b': 'WEISS', '533b': 'WEISS', '540b': 'SPITZ', '547b': 'PLATZEK', '710b': 'WEISS'},
    gone: ['13', '282', '533', '540', '547', '710']},
  {t: '8', date: '1941-10-23', rows: 1006, struck: 6, total: 1000, tiers: {one: 231, several: 305, none: 464},
    swapped: {'13b': 'NUHSBAUM', '290b': 'LAMBERG', '528b': 'NUHSBAUM', '567b': 'TAUSIK', '684b': 'KURZ', '768b': 'SCHARF'},
    gone: ['13', '290', '528', '567', '684', '768'], faint: 70},
];

for (const C of CASES) {
  const T = links.transports[C.t];
  const people = JSON.parse(fs.readFileSync(path.join(ROOT, T.people), 'utf8'));
  const csv = path.join(ROOT, path.dirname(T.people), 'transport-0' + C.t + '_transcription.csv');
  const rows = readCsv(fs.readFileSync(csv, 'utf8'));
  const struck = rows.filter(r => STRUCK.test(r.flags));
  const nums = new Set(people.people.map(numOf));

  test('Transport ' + C.t + ' is described like the first five', () => {
    assert.equal(T.date, C.date);
    assert.equal(T.from, 'Vienna');
    assert.equal(T.to, 'Łódź');
    assert.ok(T.citation.includes('<doc>'), 'citation takes the page document number');
    assert.equal(people.t, C.t);
  });

  test('Transport ' + C.t + ' holds the people on the final list', () => {
    assert.equal(rows.length, C.rows, 'transcription rows');
    assert.equal(struck.length, C.struck, 'struck-through rows');
    assert.equal(people.people.length, C.total);
    const tiers = {};
    for (const p of people.people) tiers[p.tier] = (tiers[p.tier] || 0) + 1;
    assert.deepEqual(tiers, C.tiers);
    assert.equal(nums.size, C.total, 'list numbers are unique');
  });

  test('Transport ' + C.t + ': nobody struck through on the list is in the people file', () => {
    for (const r of struck) assert.ok(!nums.has(r.list_no), r.list_no + ' ' + r.surname + ' is left out');
    const names = people.people.map(p => p.s + '|' + p.g + '|' + p.b);
    for (const r of struck.filter(r => r.surname))
      assert.ok(!names.includes(r.surname + '|' + r.given_names + '|' + r.birth_date), r.surname + ' is left out');
  });

  test('Transport ' + C.t + ': the people swapped in are on it, the people they replaced are not', () => {
    const by = Object.fromEntries(people.people.map(p => [numOf(p), p]));
    for (const [n, s] of Object.entries(C.swapped)) assert.equal(by[n] && by[n].s, s, n);
    for (const n of C.gone) assert.ok(!by[n], n + ' is gone');
  });

  if (C.faint) test('Transport ' + C.t + ': the faint-copy flags are kept', () => {
    assert.equal(people.people.filter(p => /faint carbon copy/.test(p.f || '')).length, C.faint);
  });

  test('Transport ' + C.t + ': every address has coordinates', () => {
    for (const p of people.people) for (const a of p.a)
      assert.ok(typeof a.la === 'number' && typeof a.lo === 'number', numOf(p) + ' ' + a.st);
  });
}

test('transports sort by date and each gets its own colour', () => {
  const c = {LINKS: links};
  vm.runInNewContext(html.match(/const TL_COLORS = [^\n]+/)[0] + '\n' +
    ['tsOrder', 'tlColor'].map(fnSource).join('\n') + '\nthis.order = tsOrder(LINKS); this.colors = this.order.map(tlColor);', c);
  assert.deepEqual(Array.from(c.order), ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.equal(new Set(c.colors).size, c.order.length, 'a different colour for each transport');
});
