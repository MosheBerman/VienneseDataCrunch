// The page carries its no-bots access policy in three places: an HTML comment,
// a visually hidden text block (aria-hidden, so screen readers skip it) and
// no-AI meta tags. The charset tag must stay within the first 1024 bytes.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('policy comment in English and German', () => {
  const c = html.match(/<!--[\s\S]*?Access policy[\s\S]*?-->/);
  assert.ok(c, 'policy comment missing');
  assert.match(c[0], /automated and AI use of this site and its data is not permitted/i);
  assert.match(c[0], /automatisierte Nutzung und die Nutzung durch KI sind für diese Website/);
});

test('hidden policy text is aria-hidden and visually hidden', () => {
  assert.match(html, /<div id="botPolicy" aria-hidden="true"[^>]*>[^<]*not permitted/);
  assert.match(html, /#botPolicy\{[^}]*clip-path:inset\(50%\)/);
});

test('no-AI meta tags', () => {
  assert.match(html, /<meta name="robots" content="noai, noimageai">/);
});

test('charset declared in the first 1024 bytes', () => {
  assert.ok(Buffer.from(html).indexOf('<meta charset') < 1024);
});
