// Sammelwohnungen layer: the built point file and its wiring in index.html.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'sammelwohnungen.geojson'), 'utf8'));
const csv = fs.readFileSync(path.join(ROOT, 'pipeline', 'sammelwohnungen', 'sammelwohnungen.csv'), 'utf8');

test('one point per house, inside Vienna, with an address and a district', () => {
  assert.ok(fc.features.length >= 20, 'at least 20 houses');
  const names = fc.features.map((f) => f.properties.name);
  assert.equal(new Set(names).size, names.length, 'no house twice');
  for (const f of fc.features){
    const [lon, lat] = f.geometry.coordinates;
    assert.ok(lon > 16.3 && lon < 16.45 && lat > 48.19 && lat < 48.25, f.properties.name + ' in central Vienna');
    assert.match(f.properties.addr, /^\S.* \d+\w*, 1\d\d0 Wien$/);
    assert.ok(['I', 'II', 'IX', 'XX'].includes(f.properties.d));
  }
});

test('every point is documented and names its sources', () => {
  for (const f of fc.features){
    const p = f.properties;
    assert.equal(p.basis, 'documented');
    assert.ok(['sw', 'awg'].includes(p.kind));
    assert.ok(['directory', 'interpolated'].includes(p.pos));
    assert.ok(p.notes.length >= 1);
    for (const n of p.notes){
      for (const k of ['en', 'de', 'src', 'src_de', 'short']) assert.ok(n[k], p.name + ' note has ' + k);
      if (n.url) assert.match(n.url, /^https:\/\/(www\.geschichtewiki\.wien\.gv\.at|www\.doew\.at)\//);
    }
  }
});

test('every CSV row reaches the map', () => {
  const rows = csv.trim().split('\n').slice(1);
  const notes = fc.features.reduce((a, f) => a + f.properties.notes.length, 0);
  assert.equal(notes, rows.length);
});

test('index.html has the switch, the overlay and EN and DE text', () => {
  assert.match(html, /id="setSwohn"/);
  assert.match(html, /swohn:\s*\{box: 'setSwohn',\s*key: 'lehmann\.showSwohn',\s*file: 'layers\/sammelwohnungen\.geojson'/);
  for (const k of ['setSwohnT', 'setSwohnD', 'swKind', 'awgKind', 'swPosApprox', 'swSourcesH', 'licItem13']){
    const hits = html.match(new RegExp('\\n  ' + k + ': ', 'g')) || [];
    assert.equal(hits.length, 2, k + ' in EN and DE');
  }
  assert.match(html, /data-i18n-html="licItem13"/);
});

test('every note reads as text in its own language, with the full source link', () => {
  for (const f of fc.features){
    for (const n of f.properties.notes){
      const where = f.properties.name;
      assert.ok(n.en && n.de, where + ' has both notes');
      assert.notEqual(n.en, n.de, where + ': the German note is not the English one');
      assert.doesNotMatch(n.en, /^_|%[0-9A-F]{2}|https?:/, where + ': the English note is not part of a link');
      assert.doesNotMatch(n.de, /^_|%[0-9A-F]{2}|https?:/, where + ': the German note is not part of a link');
    }
  }
  const rem = fc.features.find(f => f.properties.name === 'Rembrandtstraße 2');
  assert.equal(rem.properties.notes[0].url, 'https://www.geschichtewiki.wien.gv.at/Stein_der_Erinnerung_-_Sammelwohnungen_2,_Rembrandtstra%C3%9Fe_2');
  assert.match(rem.properties.notes[0].de, /Stein der Erinnerung/);
});
