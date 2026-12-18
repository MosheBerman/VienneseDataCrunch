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

test('the check sits under the book on the loading screen and loads Turnstile explicitly', () => {
  const boot = html.indexOf('<div id="boot">');
  const gate = html.indexOf('id="tsGate"');
  const book = html.indexOf('<div class="bookwrap">', boot);
  const spin = html.indexOf('<div class="spin"></div>', boot);
  assert.ok(boot >= 0 && book > boot && gate > book && spin > gate, 'book, then the check, then the spinner');
  const script = html.indexOf('// ---- Cloudflare Turnstile check at the door');
  assert.ok(script > gate, 'the gate script runs once the gate exists');
  assert.ok(script < html.indexOf("map.once('idle'"), 'and before the map code that waits on it');
  assert.match(html, /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js\?onload=onTurnstileLoad&render=explicit/);
});

test('the map opens only once the check has passed', () => {
  assert.match(html, /window\.__tsReady = new Promise/);
  assert.match(html, /\(window\.__tsReady \|\| Promise\.resolve\(\)\)\.then\(\(\) => \{ checkOk = true; maybeFinishIntro\(\); \}\)/);
  assert.match(html, /if \(checkOk\) finishIntro\(\); else \$\('boot'\)\.classList\.add\('needcheck'\);/);
  assert.doesNotMatch(html, /setTimeout\(finishIntro, 12000\)/, 'the 12-second fallback does not skip the check');
});
