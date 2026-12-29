import { scan, type Tools } from '@cs/scan';
import { nodeTools } from '@cs/scan/node';
import { RULES } from '@cs/scan/rules';
import { beforeAll, expect, test } from 'vitest';
import { LOOKS } from './looks';
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
test('every pattern has an example', () => {
  expect(Object.keys(LOOKS).sort()).toEqual(Object.keys(RULES).sort());
});
test('our scanner finds each wasteful example, and nothing in the better ones', async () => {
  const wrong: string[] = [];
  for (const [rule, l] of Object.entries(LOOKS)) {
    const at = async (text: string) =>
      (await scan([{ path: l.path, text }], tools, { size: 80 })).map((f) => `${f.rule}:${f.line}`);
    const waste = await at(l.waste),
      better = await at(l.better);
    if (waste.join() !== `${rule}:${l.line}`) wrong.push(`${rule}, wasteful: ${waste.join() || 'nothing'}`);
    if (better.length) wrong.push(`${rule}, better: ${better.join()}`);
  }
  expect(wrong).toEqual([]);
});
