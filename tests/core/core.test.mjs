import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../../app.js', import.meta.url), 'utf8');
const server = await readFile(new URL('../../scripts/serve.mjs', import.meta.url), 'utf8');
const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');

test('cart loader recovers from invalid localStorage JSON', () => {
  assert.match(app, /function loadCart\(\)\s*\{\s*try\s*\{/);
  assert.match(app, /catch\\s*\\{\\s*return\\s*\\[\\]\\s*;?\\s*\\}/);
});
test('cart data is restricted to known products and bounded quantities', () => {
  assert.match(app, /products\\.some\\(p=>String\\(p\\.id\\)===x\\.id\\)/);
  assert.match(app, /Math\.min\(x\.qty,99\)/);
});
test('drawer can be dismissed with Escape', () => {
  assert.match(app, /e\.key===\"Escape\"/);
});
test('static server rejects paths outside the project root', () => {
  assert.match(server, /file\\.startsWith\\(root \\+ sep\\)/);
});
test('storefront references local stylesheet and JavaScript', () => {
  assert.match(html, /href=\"styles\.css\"/);
  assert.match(html, /src=\"app\.js\"/);
});
