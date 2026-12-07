// District border layers: the two outline files and how index.html picks
// between them. The 1938 book uses Vienna's 21 districts (1920-Oct 1938);
// the 1939-42 books use Greater Vienna's numbering (approximate outlines).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const load = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', f), 'utf8'));
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII',
  'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII'];

function parts(fc){
  const polys = fc.features.filter((f) => f.geometry.type !== 'Point');
  const labels = fc.features.filter((f) => f.properties.label === 1);
  return {polys, labels};
}

function inVienna(fc){
  for (const f of fc.features){
    const flat = JSON.stringify(f.geometry.coordinates).match(/-?\d+\.?\d*/g).map(Number);
    for (let i = 0; i < flat.length; i += 2){
      assert.ok(flat[i] > 16.1 && flat[i] < 16.6, 'lon in Vienna: ' + flat[i]);
      assert.ok(flat[i + 1] > 48.1 && flat[i + 1] < 48.35, 'lat in Vienna: ' + flat[i + 1]);
    }
  }
}

test('1938 file: the 21 districts of 1920 to October 1938, one label each', () => {
  const fc = load('districts-1938.geojson');
  const {polys, labels} = parts(fc);
  assert.deepEqual(polys.map((f) => f.properties.n), Array.from({length: 21}, (_, i) => i + 1));
  assert.equal(labels.length, 21);
  for (const f of polys){
    assert.equal(f.properties.roman, ROMAN[f.properties.n]);
    assert.equal(f.properties.approx, false);
    assert.match(f.properties.src, /TU Wien/);
  }
  assert.equal(polys.find((f) => f.properties.n === 14).properties.name, 'Rudolfsheim');
  inVienna(fc);
});

test('1939 file: Greater Vienna numbering I-XXII, changed districts marked approximate', () => {
  const fc = load('districts-1939.geojson');
  const {polys, labels} = parts(fc);
  assert.deepEqual(polys.map((f) => f.properties.n), Array.from({length: 22}, (_, i) => i + 1));
  assert.equal(labels.length, 22);
  const by = Object.fromEntries(polys.map((f) => [f.properties.n, f.properties]));
  assert.equal(by[14].name, 'Penzing');
  assert.equal(by[15].name, 'Fünfhaus');
  assert.equal(by[22].name, 'Groß-Enzersdorf');
  for (const n of [13, 14, 15, 21, 22]){
    assert.equal(by[n].approx, true, n + ' approximate');
    assert.match(by[n].src, /data\.wien\.gv\.at/);
  }
  assert.equal(by[1].approx, false);
  assert.match(fc.note, /Approximate/);
  inVienna(fc);
});

test('the 1938 book gets the 1938 file, later books the 1939 file', () => {
  const m = html.match(/function districtFile\(year\)\{[\s\S]*?\n\}/);
  assert.ok(m, 'districtFile found');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(m[0], ctx);
  assert.equal(ctx.districtFile('1938'), 'layers/districts-1938.geojson');
  for (const y of ['1939', '1940', '1941', '1942'])
    assert.equal(ctx.districtFile(y), 'layers/districts-1939.geojson');
});

test('the switch is in the Layers panel with English and German text', () => {
  const panel = html.slice(html.indexOf('<div id="layersPanel"'), html.indexOf('<header>'));
  assert.match(panel, /id="setDistricts"/);
  assert.equal((html.match(/setDistrictsT:/g) || []).length, 2);
  assert.equal((html.match(/setDistrictsD:/g) || []).length, 2);
  assert.equal((html.match(/licItem12:/g) || []).length, 2);
  assert.match(html, /if \(districtsOn\(\)\) setDistrictLayer\(true\); \/\/ district scheme follows/);
});
