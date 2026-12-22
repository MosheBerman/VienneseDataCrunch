// Arrests layer (experimental): the point file and its wiring in index.html.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const fc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arrests.geojson'), 'utf8'));

test('one point per person, inside Vienna, with a dated report and an address', () => {
  assert.ok(fc.features.length >= 1);
  const names = fc.features.map((f) => f.properties.name);
  assert.equal(new Set(names).size, names.length, 'no person twice');
  for (const f of fc.features){
    const p = f.properties;
    const [lon, lat] = f.geometry.coordinates;
    assert.ok(lon > 16.18 && lon < 16.58 && lat > 48.11 && lat < 48.33, p.name + ' in Vienna');
    assert.match(p.rep, /^19(38|39|40|41|42|43|44|45)-\d\d-\d\d$/, p.name + ' report date');
    if (p.date) assert.match(p.date, /^\d{4}-\d\d-\d\d$/);
    assert.match(p.addr, /^[IVX]+\., \S.* \d+\w*$/, p.name + ' address as written');
    assert.ok(['directory', 'street'].includes(p.pos));
    for (const k of ['charge_en', 'charge_de', 'src', 'src_de']) assert.ok(p[k], p.name + ' has ' + k);
  }
});

test('only adults: everyone was 18 or older on the day of the report', () => {
  for (const f of fc.features){
    const p = f.properties;
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(p.born);
    assert.ok(m, p.name + ' has a birth date');
    const born = Date.UTC(+m[3], +m[2] - 1, +m[1]);
    const [y, mo, d] = (p.date || p.rep).split('-').map(Number);
    const age18 = Date.UTC(+m[3] + 18, +m[2] - 1, +m[1]);
    assert.ok(born < age18 && Date.UTC(y, mo - 1, d) >= age18, p.name + ' was an adult');
  }
});

test('no sexuality charges and no victims in the file', () => {
  const text = JSON.stringify(fc);
  assert.doesNotMatch(text, /Unzucht|homosex|sexual|unzücht|obscene|Mädchen|Notzucht|Geschädigt/i);
  for (const f of fc.features) assert.deepEqual(Object.keys(f.properties).sort(),
    ['addr', 'book_de', 'book_en', 'born', 'charge_de', 'charge_en', 'date', 'name', 'occ', 'pos', 'rep', 'src', 'src_de', 'year']);
});

test('index.html has the experimental switch, the overlay and EN and DE text', () => {
  assert.match(html, /<div class="setrow" data-stage="exp"><input type="checkbox" id="setArrests">/);
  assert.match(html, /arrests:\s*\{box: 'setArrests',\s*key: 'lehmann\.showArrests',\s*file: 'layers\/arrests\.geojson'/);
  for (const k of ['setArrestsT', 'setArrestsD', 'arArrested', 'arReported', 'arBorn', 'arCharge', 'arClaim', 'arStreet', 'licItem14']){
    const hits = html.match(new RegExp('\\n  ' + k + ': ', 'g')) || [];
    assert.equal(hits.length, 2, k + ' in EN and DE');
  }
  assert.match(html, /data-i18n-html="licItem14"/);
  assert.match(html, /arClaim: "This is the Nazi-era police’s own account, not an established fact\./);
});
