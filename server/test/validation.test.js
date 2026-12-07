import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanFields, lineItemsTotals, validateItems } from '../src/lib/resource.js';

const FIELDS = [
  { name: 'name', required: true, max: 10 },
  { name: 'kind', type: 'enum', enum: ['product', 'service'], default: 'product' },
  { name: 'price', type: 'number', min: 0 },
  { name: 'stock', type: 'int', min: 0 },
  { name: 'active', type: 'bool' },
  { name: 'due', type: 'date' },
];

test('cleanFields trims text and applies defaults', () => {
  const out = cleanFields(FIELDS, { name: '  Widget  ' });
  assert.equal(out.name, 'Widget');
  assert.equal(out.kind, 'product');
  assert.equal(out.price, null);
});

test('cleanFields rejects a missing required field', () => {
  assert.throws(() => cleanFields(FIELDS, { name: '   ' }), /required/i);
});

test('cleanFields rejects an invalid enum', () => {
  assert.throws(() => cleanFields(FIELDS, { name: 'x', kind: 'nope' }), /must be one of/);
});

test('cleanFields enforces numeric bounds and integers', () => {
  assert.throws(() => cleanFields(FIELDS, { name: 'x', price: -1 }), /at least/);
  assert.throws(() => cleanFields(FIELDS, { name: 'x', stock: 1.5 }), /whole number/);
  assert.equal(cleanFields(FIELDS, { name: 'x', stock: '4' }).stock, 4);
});

test('cleanFields ignores fields that are not configured', () => {
  const out = cleanFields(FIELDS, { name: 'x', company_id: 999, role: 'admin' });
  assert.equal(out.company_id, undefined);
  assert.equal(out.role, undefined);
});

test('cleanFields partial update only returns provided fields', () => {
  const out = cleanFields(FIELDS, { price: '12.5' }, { partial: true });
  assert.deepEqual(out, { price: 12.5 });
});

test('cleanFields rejects an invalid date', () => {
  assert.throws(() => cleanFields(FIELDS, { name: 'x', due: 'not-a-date' }), /valid date/);
});

test('validateItems rejects empty and zero quantities', () => {
  assert.throws(() => validateItems([]), /at least one line/);
  assert.throws(() => validateItems([{ description: 'a', qty: 0, unit_price: 1 }]), /greater than zero/);
  assert.throws(() => validateItems([{ description: '', qty: 1, unit_price: 1 }]), /description/);
});

test('lineItemsTotals rounds to cents', () => {
  assert.equal(lineItemsTotals([{ qty: 3, unit_price: 0.1 }, { qty: 1, unit_price: 2.35 }]), 2.65);
});
