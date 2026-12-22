// Transport 6 (Vienna to Łódź, 15 Oct 1941): the people file holds the
// 1,000 people on the final list. The 11 people struck through on the
// list were taken off it and must not show anywhere as deported.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const links = JSON.parse(fs.readFileSync(path.join(ROOT, 'transports', 'links.json'), 'utf8'));
const T6 = links.transports['6'];
const people = JSON.parse(fs.readFileSync(path.join(ROOT, T6.people), 'utf8'));
const csvPath = path.join(ROOT, path.dirname(T6.people), 'transport-06_transcription.csv');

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
const rows = readCsv(fs.readFileSync(csvPath, 'utf8'));
const struck = rows.filter(r => /(^|;)\s*scan_note:struck through on the list/.test(r.flags));
const numOf = p => String(p.n) + (p.nx || '');

test('Transport 6 is described like the first five', () => {
  assert.equal(T6.date, '1941-10-15');
  assert.equal(T6.from, 'Vienna');
  assert.equal(T6.to, 'Łódź');
  assert.ok(T6.citation.includes('<doc>'), 'citation takes the page document number');
  assert.equal(people.t, '6');
});

test('the people file holds the 1,000 people on the final list', () => {
  assert.equal(rows.length, 1011, 'transcription rows');
  assert.equal(struck.length, 11, 'struck-through rows');
  assert.equal(people.people.length, 1000);
  const tiers = {};
  for (const p of people.people) tiers[p.tier] = (tiers[p.tier] || 0) + 1;
  assert.deepEqual(tiers, {one: 211, several: 328, none: 461});
  const nums = new Set(people.people.map(numOf));
  assert.equal(nums.size, 1000, 'list numbers are unique');
});

test('nobody struck through on the list is in the people file', () => {
  const nums = new Set(people.people.map(numOf));
  for (const r of struck) assert.ok(!nums.has(r.list_no), r.list_no + ' ' + r.surname + ' is left out');
  const names = people.people.map(p => p.s + '|' + p.g + '|' + p.b);
  for (const r of struck.filter(r => r.surname))
    assert.ok(!names.includes(r.surname + '|' + r.given_names + '|' + r.birth_date), r.surname + ' is left out');
});

test('the people swapped in for illness are on it', () => {
  const by = Object.fromEntries(people.people.map(p => [numOf(p), p]));
  assert.equal(by['35c'].s, 'ANDACHT');
  assert.equal(by['260b'].s, 'WENGER');
  assert.equal(by['1000b'].s, 'FEIGL');
  assert.ok(!by['35'] && !by['35b'] && !by['260'] && !by['1000'], 'the people they replaced are gone');
});

test('Transport 6 sorts after the first five and gets its own colour', () => {
  const c = {LINKS: links};
  vm.runInNewContext(html.match(/const TL_COLORS = [^\n]+/)[0] + '\n' +
    ['tsOrder', 'tlColor'].map(fnSource).join('\n') + '\nthis.order = tsOrder(LINKS); this.colors = this.order.map(tlColor);', c);
  assert.deepEqual(Array.from(c.order), ['1', '2', '3', '4', '5', '6']);
  assert.equal(new Set(c.colors).size, 6, 'six different colours');
});

test('every address with a pin has coordinates', () => {
  for (const p of people.people) for (const a of p.a) {
    assert.ok(typeof a.la === 'number' && typeof a.lo === 'number', numOf(p) + ' ' + a.st);
  }
});
