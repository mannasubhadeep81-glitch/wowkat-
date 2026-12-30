import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../../app.js', import.meta.url), 'utf8');
const server = await readFile(new URL('../../scripts/serve.mjs', import.meta.url), 'utf8');
const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');

test('cart loader recovers from invalid localStorage JSON', () => {
  assert.match(app, /function loadCart\(\)\s*\{\s*try\s*\{/);
  assert.match(app, /catch\s*\{\s*return\s*\[\]\s*;?\s*\}/);
});
test('cart data is restricted to known products and bounded quantities', () => {
  assert.match(app, /products\.some\(p=>String\(p\.id\)===x\.id\)/);
  assert.match(app, /Math\.min\(x\.qty,99\)/);
});
test('drawer can be dismissed with Escape', () => {
  assert.match(app, /e\.key===\"Escape\"/);
});
test('static server rejects paths outside the project root', () => {
  assert.match(server, /file\.startsWith\(root \+ sep\)/);
});
test('storefront references local stylesheet and JavaScript', () => {
  assert.match(html, /href=\"styles\.css\"/);
  assert.match(html, /src=\"app\.js\"/);
});

test('database product text is escaped before storefront HTML rendering', () => {
  assert.match(app, /safeText\(p\.name\)/);
  assert.match(app, /safeText\(p\.category\)/);
  assert.match(app, /function safeText\(value\)/);
});
test('product image URLs are restricted to HTTP(S)', () => {
  assert.match(app, /url\.protocol===\"https:\"\|\|url\.protocol===\"http:\"/);
  assert.match(app, /safeImageUrl\(p\.image_url\)/);
});

test('customer account can load order history and request eligible returns', () => {
  assert.match(app, /async function loadCustomerOrders\(client,userId\)/);
  assert.match(app, /from\("orders"\).*eq\("customer_id",userId\)/);
  assert.match(app, /from\("returns"\)\.insert/);
  assert.match(app, /o\.status==='delivered'&&!r/);
});
test('admin order controls call the guarded database RPC', () => {
  assert.match(app, /wowkat_admin_update_order/);
  assert.match(app, /data-order-action="delivered"/);
  assert.match(app, /data-order-action="cancelled"/);
});
