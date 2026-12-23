import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSigns, receipts } from './receipt.js';
const shop = { name: 'Lemonade', prices: { small: 2, large: 4, medium: 3 } };
test('receipts', () => assert.deepEqual(receipts([{ id: 1, cups: 2, size: 'large' }, { id: 2, cups: 1, size: 'small' }], shop), ['Lemonade #1: 2 x large (item 1)', 'Lemonade #2: 1 x small (item 3)']));
test('no orders', () => assert.deepEqual(receipts([], shop), []));
test('signs', async () => assert.deepEqual(await checkSigns(async (s) => s.length), [4, 6, 9]));
