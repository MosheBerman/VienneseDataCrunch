// Path to deportation: which follow records link to a transport person,
// and the steps the follow view shows for them.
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
const FNS = ['tlPk', 'tlNum', 'tlIndex', 'tlEffective', 'tlStatus', 'tlPinAddress', 'tsOrder',
  'hsHnKey', 'hsDist', 'pdIndex', 'pdFind', 'pdLastYear', 'pdSwohn', 'pdSteps'];
function setup(){
  const links = JSON.parse(fs.readFileSync(path.join(ROOT, 'transports', 'links.json'), 'utf8'));
  const c = {LINKS: links, PEOPLE: {}};
  for (const [tid, tr] of Object.entries(links.transports))
    if (tr.people) c.PEOPLE[tid] = JSON.parse(fs.readFileSync(path.join(ROOT, tr.people), 'utf8'));
  vm.runInNewContext('const PD_STATION = {la: 48.19285, lo: 16.39036};' + FNS.map(fnSource).join('\n') + `
    const order = tsOrder(LINKS);
    const idx = {};
    for (const tid of order) idx[tid] = tlIndex(tid, PEOPLE[tid]);
    const eff = tlEffective(LINKS, {}, idx);
    this.order = order; this.idx = idx; this.eff = eff;
    this.index = pdIndex(order, idx, eff, tlStatus, tlPinAddress);
    this.find = pdFind; this.steps = pdSteps; this.swohn = pdSwohn; this.status = tlStatus; this.last = pdLastYear;`, c);
  return c;
}
const c = setup();
const J = v => JSON.parse(JSON.stringify(v));

test('the index holds only likely and confirmed people, keyed by their directory records', () => {
  const keys = Object.keys(c.index);
  assert.ok(keys.length > 1000, 'many records link to a transport person: ' + keys.length);
  for (const k of keys){
    assert.match(k, /^19(38|39|40|41|42):\d+$/);
    for (const h of c.index[k]){
      assert.ok(h.st === 'likely' || h.st === 'confirmed');
      assert.ok(h.g.r.some(r => r[0] === k), 'the pin address holds the record');
    }
  }
});

test('a likely match leads from the last book address to the Aspangbahnhof and Opole', () => {
  const stops = [{year: '1938', id: 66882}, {year: '1939', id: null}];
  const hit = c.find(stops, c.index);
  assert.ok(hit, 'found');
  assert.equal(hit.t, '1');
  assert.equal(hit.st, 'likely');
  assert.equal(hit.p.s, 'DUBSKY');
  const s = J(c.steps(hit, c.LINKS.transports[hit.t], null));
  assert.deepEqual(s.map(x => x.k), ['addr', 'lager', 'station', 'dest']);
  assert.equal(s[0].st, 'Sternwartestraße');
  assert.equal(s[0].hn, '6');
  assert.equal(s[0].year, '1939');
  assert.equal(s[0].sw, null);
  assert.equal(s[2].date, '1941-02-15');
  assert.equal(s[3].to, 'Opole');
});

test('a confirmed link wins over a likely one', () => {
  const hit = c.find([{year: '1938', id: 66882}, {year: '1938', id: 23953}], c.index);
  assert.equal(hit.st, 'confirmed');
  assert.equal(String(hit.p.n), '30');
});

test('records that link to no transport person give no path', () => {
  assert.equal(c.find([{year: '1938', id: null}, {year: '1942', id: 999999999}], c.index), null);
  assert.equal(c.find([], c.index), null);
});

test('the Sammelwohnung note shows only for a house on the list', () => {
  const gj = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'sammelwohnungen.geojson'), 'utf8'));
  const f = gj.features.find(x => /Haidgasse 12$/.test(x.properties.name));
  assert.ok(f, 'Haidgasse 12 on the list');
  const [lo, la] = f.geometry.coordinates;
  assert.equal(c.swohn({hn: '12', la: la + 0.0001, lo: lo}, gj).properties.name, f.properties.name);
  assert.equal(c.swohn({hn: '14', la: la, lo: lo}, gj), null);
  assert.equal(c.swohn({hn: '12', la: la + 0.01, lo: lo}, gj), null);
  assert.equal(c.swohn(null, gj), null);
});

test('the last book year is the latest record behind the address', () => {
  assert.equal(c.last({r: [['1938:1'], ['1941:2'], ['1939:3']]}), '1941');
  assert.equal(c.last({}), '');
});
