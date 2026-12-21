import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tsImport } from 'tsx/esm/api';

const { usageShares } = await tsImport('../../web/src/lib/shares.ts', import.meta.url);

test('usage shares handle empty windows, missing keys and small categories', () => {
  assert.deepEqual(usageShares([], 0), []);
  const rows = Array.from({ length: 8 }, (_, value) => ({ name: String(value), value }));
  const shares = usageShares(rows, 40);
  assert.equal(shares.length, 7);
  assert.equal(shares[0].percent, 17.5);
  assert.equal(shares.at(-1).value, 13);
  assert.equal(shares.reduce((sum, item) => sum + item.percent, 0), 100);
});
