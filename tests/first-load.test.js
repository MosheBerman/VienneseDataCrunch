// First load: the opening year's pins (points.geojson) start downloading
// from <head>, before Mapbox GL JS, and loadYearData() takes that result.
// These tests check the early script picks the same file the app would
// load for every kind of link, so the early download is never wasted.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function earlyScript() {
  const start = html.indexOf('// ---- first-load pins');
  assert.ok(start > 0, 'early pins script found');
  const open = html.lastIndexOf('<script>', start);
  const close = html.indexOf('</script>', start);
  return html.slice(open + '<script>'.length, close);
}

// YEARS manifest from the main script: year -> geojson path.
function yearsManifest() {
  const m = /const YEARS = \{([\s\S]*?)\n\};/.exec(html);
  assert.ok(m, 'YEARS manifest found');
  const out = {};
  const re = /'(\d{4})':\s*\{[^}]*kind:\s*'layer'[^}]*geojson:\s*'([^']+)'/g;
  let r;
  while ((r = re.exec(m[1]))) out[r[1]] = r[2];
  return out;
}

// What the main script would load for a hash (same rule as its share-link restore).
function mainYearFor(hash, years) {
  const keys = Object.keys(years).join('|');
  const m = hash.match(new RegExp('^#(' + keys + ')\\/([\\d.]+)\\/(-?[\\d.]+)\\/(-?[\\d.]+)'));
  return (m && years[m[1]]) ? m[1] : '1938';
}

function runEarly(hash) {
  const fetched = [];
  const ctx = {
    location: {hash},
    window: {},
    fetch: url => { fetched.push(url); return Promise.resolve({ok: true, json: () => Promise.resolve({features: []})}); },
  };
  vm.createContext(ctx);
  vm.runInContext(earlyScript(), ctx);
  return {early: ctx.window._earlyPoints, fetched};
}

test('early script fetches the same pins file the app loads', () => {
  const years = yearsManifest();
  assert.deepEqual(Object.keys(years).sort(), ['1938', '1939', '1940', '1941', '1942']);
  const hashes = ['', '#', '#1938/12/48.2/16.37', '#1940/14.5/48.21/16.38', '#1942/9/-1/-2',
    '#1939', '#1939/', '#1941/x/1/2', '#1937/12/48.2/16.37', '#about', '#1941/13/48.2/16.37/extra'];
  for (const h of hashes) {
    const {early, fetched} = runEarly(h);
    const want = years[mainYearFor(h, years)];
    assert.equal(fetched.length, 1, `one fetch for ${JSON.stringify(h)}`);
    assert.equal(fetched[0], want, `hash ${JSON.stringify(h)}`);
    assert.equal(early.url, want);
  }
});

test('a failed early download resolves to null, so the app refetches', async () => {
  const ctx = {location: {hash: ''}, window: {}, fetch: () => Promise.reject(new Error('offline'))};
  vm.createContext(ctx);
  vm.runInContext(earlyScript(), ctx);
  assert.equal(await ctx.window._earlyPoints.data, null);
  const ctx2 = {location: {hash: ''}, window: {}, fetch: () => Promise.resolve({ok: false})};
  vm.createContext(ctx2);
  vm.runInContext(earlyScript(), ctx2);
  assert.equal(await ctx2.window._earlyPoints.data, null);
});

test('early script runs before Mapbox GL JS and loadYearData uses it once', () => {
  const early = html.indexOf('// ---- first-load pins');
  const mapboxJs = html.indexOf('<script src="https://api.mapbox.com/mapbox-gl-js/');
  assert.ok(early > 0 && mapboxJs > early, 'early pins script comes before the Mapbox script tag');
  const ld = /async function loadYearData\(\)\{([\s\S]*?)\n\}/.exec(html);
  assert.ok(ld, 'loadYearData found');
  assert.ok(ld[1].includes('window._earlyPoints = null'), 'early result is consumed once');
  assert.ok(ld[1].includes('early.url === url'), 'early result only used for the matching year');
});
