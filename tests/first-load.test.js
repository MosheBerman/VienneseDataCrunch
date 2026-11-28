// First load: the opening year's small pins file (points.min.json) starts
// downloading from <head>, before Mapbox GL JS, and loadYearData() takes
// that result. The member lists (points.members.json) follow. These tests
// check the early script picks the same file the app would load for every
// kind of link, and that the small files match points.geojson exactly.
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
    const want = years[mainYearFor(h, years)].replace(/points\.geojson$/, 'points.min.json');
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

// The decoding helpers, run against the committed files: every pin must
// come back as it is in points.geojson (coordinates within 1e-7 degrees).
function pinHelpers() {
  const start = html.indexOf('// ---- pins: small file first');
  const end = html.indexOf('async function loadYearData()');
  assert.ok(start > 0 && end > start, 'pin helper block found');
  const ctx = {allFeatures: [], featByRec: new Map(), fetch: () => Promise.reject(new Error('no network'))};
  vm.createContext(ctx);
  vm.runInContext(html.slice(start, end) + '\nthis.featuresFromMin = featuresFromMin; this.membersFromDeltas = membersFromDeltas; this.validMin = validMin;', ctx);
  return ctx;
}

test('small pin files match points.geojson for every year (rebuild: python3 pipeline/build_points_min.py)', () => {
  const h = pinHelpers();
  const years = yearsManifest();
  for (const [year, geo] of Object.entries(years)) {
    const root = path.join(__dirname, '..');
    const gj = JSON.parse(fs.readFileSync(path.join(root, geo), 'utf8'));
    const min = JSON.parse(fs.readFileSync(path.join(root, geo.replace(/points\.geojson$/, 'points.min.json')), 'utf8'));
    const mem = JSON.parse(fs.readFileSync(path.join(root, geo.replace(/points\.geojson$/, 'points.members.json')), 'utf8'));
    assert.ok(h.validMin(min), `${year}: points.min.json is well formed`);
    assert.equal(min.n, gj.features.length, `${year}: pin count`);
    assert.equal(mem.n, gj.features.length, `${year}: member list count`);
    const feats = h.featuresFromMin(min);
    const members = h.membersFromDeltas(mem.m);
    for (let i = 0; i < gj.features.length; i++) {
      const a = gj.features[i], b = feats[i];
      const pa = a.properties, pb = b.properties;
      for (const k of Object.keys(pa)) assert.ok(k === 'm' || k in pb, `${year} pin ${i}: property ${k} kept`);
      if (Math.abs(a.geometry.coordinates[0] - b.geometry.coordinates[0]) > 1e-7 ||
          Math.abs(a.geometry.coordinates[1] - b.geometry.coordinates[1]) > 1e-7) assert.fail(`${year} pin ${i}: coordinates differ`);
      if (pa.q !== pb.q || pa.qc.join() !== pb.qc.join() || (pa.ir || 0) !== (pb.ir || 0) || pb.fi !== i)
        assert.fail(`${year} pin ${i}: tier, counts, flag or index differ`);
      if (pa.m.join() !== members[i].join()) assert.fail(`${year} pin ${i}: member ids differ`);
    }
  }
});

test('member lists arrive after the pins, with a fallback to points.geojson', async () => {
  const min = {v: 1, n: 2, scale: 10, lo: [163, 164], la: [482, 483], q: [0, 2], qc: [1, 0, 0, 0, 0, 2], ir: [1]};
  const geoFeats = [{properties: {m: [5]}}, {properties: {m: [7, 9]}}];
  for (const membersOk of [true, false]) {
    const h = pinHelpers();
    const urls = [];
    h.fetch = url => {
      urls.push(url);
      if (url.endsWith('points.members.json')) return Promise.resolve(membersOk
        ? {ok: true, json: async () => ({v: 1, n: 2, m: [[5], [7, 2]]})} : {ok: false});
      return Promise.resolve({ok: true, json: async () => ({features: geoFeats})});
    };
    vm.runInContext(`
      allFeatures = featuresFromMin(__min);
      allFeatures.push({properties: {m: ['1938:a1'], q: 3}});
      pinMembersLoaded = false;
      pinMembersReady = loadPinMembers('data/points.geojson', allFeatures, 2).finally(() => { pinMembersLoaded = true; });
    `, Object.assign(h, {__min: min}));
    assert.equal(h.allFeatures[1].properties.ir, 1);
    assert.equal(h.allFeatures[1].properties.m, undefined, 'no members before the second file');
    const ids = await vm.runInContext('pinMembersOf(1)', h);
    assert.equal(JSON.stringify(ids), '[7,9]');
    assert.equal(h.featByRec.get(9), h.allFeatures[1]);
    assert.equal(h.featByRec.get('1938:a1'), h.allFeatures[2], 'added addresses stay indexed');
    assert.equal(vm.runInContext('pinMembersLoaded', h), true);
    assert.deepEqual([...urls], membersOk ? ['data/points.members.json'] : ['data/points.members.json', 'data/points.geojson']);
  }
});
