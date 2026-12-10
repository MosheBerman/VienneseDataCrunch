// The Turnstile gate: the live default must be the real site key, and
// Cloudflare's test key may only come in through the test override.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('live site key is the real widget key', () => {
  assert.match(html, /var TURNSTILE_SITE_KEY = '0x4AAAAAAGpZx24sM_mV1E06';/);
});

test('no Cloudflare test key in the page', () => {
  assert.doesNotMatch(html, /[123]x0000000000000000000000?A[AB]/);
});

test('gate sits before the map and loads Turnstile explicitly', () => {
  assert.ok(html.indexOf('id="tsGate"') < html.indexOf('<div id="map"></div>'));
  assert.match(html, /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?onload=onTurnstileLoad&render=explicit/);
});
