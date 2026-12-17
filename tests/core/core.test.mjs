import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPaise, rupeesToPaise, splitProportional } from '../../shared/core/format.js';
import { slugify } from '../../shared/core/slug.js';
import { v, validate } from '../../shared/core/validate.js';
import { MemoryStore } from '../../shared/core/store/memory-store.js';

test('Indian currency formatting and conversion are consistent', () => {
  assert.equal(formatPaise(129950), '₹1,299.50');
  assert.equal(rupeesToPaise('1,299.50'), 129950);
});
test('proportional allocation preserves every paise', () => {
  const parts = splitProportional(101, [1, 1, 1]);
  assert.deepEqual(parts, [34, 34, 33]);
  assert.equal(parts.reduce((a, b) => a + b, 0), 101);
});
test('slug generation normalizes punctuation and empty input', () => {
  assert.equal(slugify('Men’s Running Shoes!'), 'mens-running-shoes');
  assert.equal(slugify('!!!'), 'item');
});
test('strict validation rejects unsupported fields', () => {
  assert.deepEqual(validate(v.object({ name: v.string({ min: 1 }) }), { name: ' WOWKAT ' }), { name: 'WOWKAT' });
  assert.throws(() => validate(v.object({ name: v.string({ min: 1 }) }), { name: 'x', extra: true }));
});
test('memory store transaction rolls back on error and commits atomically', async () => {
  const store = new MemoryStore();
  await store.set('products', 'p1', { stock: 4 });
  await assert.rejects(store.runTransaction(async tx => {
    const p = await tx.get('products', 'p1');
    await tx.update('products', 'p1', { stock: p.stock - 1 });
    throw new Error('rollback');
  }));
  assert.equal((await store.get('products', 'p1')).stock, 4);
  await store.runTransaction(async tx => {
    const p = await tx.get('products', 'p1');
    await tx.update('products', 'p1', { stock: p.stock - 1 });
  });
  assert.equal((await store.get('products', 'p1')).stock, 3);
});
