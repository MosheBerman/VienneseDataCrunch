// Experiment, then promote: layer rows marked data-stage="exp" live in a
// hidden Experimental section of the Layers panel until promoted.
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

test('the URL flag reads exp=1 and exp=0 and ignores look-alikes', () => {
  const ctx = {location: {search: ''}};
  vm.runInNewContext(fnSource('expUrlFlag') + '; this.f = expUrlFlag;', ctx);
  assert.equal(ctx.f('?exp=1'), '1');
  assert.equal(ctx.f('?a=2&exp=0'), '0');
  assert.equal(ctx.f('?exp=1&b=3'), '1');
  assert.equal(ctx.f(''), null);
  assert.equal(ctx.f('?exp=10'), null);
  assert.equal(ctx.f('?nexp=1'), null);
});

test('the Experimental section sits in the Layers panel, hidden by default', () => {
  const panel = html.slice(html.indexOf('<div id="layersPanel"'), html.indexOf('<header>'));
  assert.match(panel, /<div id="expSection" hidden>/);
  assert.match(panel, /<div id="expRows"><\/div>/);
  assert.match(html, /<input type="checkbox" id="setExp">/);
});

test('an experimental overlay stays off while experiments are hidden', () => {
  assert.match(fnSource('overlayOn'), /isExpRow\(OVERLAYS\[id\]\.box\) && !showExp\(\)\) return false/);
});

test('the share link keeps experiments on when they are shown', () => {
  assert.match(html, /location\.pathname \+ \(showExp\(\) \? '\?exp=1' : ''\) \+ viewHash\(\)/);
});

test('both languages carry the experiment strings', () => {
  for (const k of ['setExpT', 'setExpD', 'expTitle', 'expNote', 'expEmpty', 'expBadge']){
    assert.equal((html.match(new RegExp('\\n  ' + k + ': "', 'g')) || []).length, 2, k + ' in EN and DE');
  }
});
