// The Layers panel groups its layers into collapsible sections.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const panel = html.slice(html.indexOf('<div id="layersPanel"'), html.indexOf('<header>'));

function section(id){
  const i = panel.indexOf('data-group="' + id + '"');
  assert.ok(i >= 0, id + ' section');
  return panel.slice(i, panel.indexOf('</details>', i));
}

test('sections come in order: Nazi-era Vienna, Transports, Map, Experimental', () => {
  const order = ['nazi', 'transports', 'map', 'exp'].map(id => panel.indexOf('data-group="' + id + '"'));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.equal((panel.match(/<details class="lyrGroup"/g) || []).length, 4);
});

test('each layer sits in its section', () => {
  for (const id of ['setSites', 'setSwohn', 'setRenames', 'setBookNames']) assert.match(section('nazi'), new RegExp('id="' + id + '"'));
  for (const id of ['tlRows', 'setTime', 'setHouses']) assert.match(section('transports'), new RegExp('id="' + id + '"'));
  assert.match(section('map'), /id="setDistricts"/);
  assert.match(section('exp'), /id="expRows"/);
  assert.equal(html.split('id="tlRows"').length - 1, 1, 'transport switches only in the Layers panel');
});

test('section names exist in English and German', () => {
  for (const k of ['grpNazi', 'grpTransports', 'grpMap', 'grpOn']){
    assert.equal(html.split(' ' + k + ': "').length - 1, 2, k);
  }
});

test('open and closed sections are remembered, and counts refresh', () => {
  assert.match(html, /const GRP_KEY = 'lehmann\.layerGroups';/);
  assert.match(html, /g\.addEventListener\('toggle'/);
  assert.match(html, /if \(open\) updateGroupCounts\(\);/);
});
