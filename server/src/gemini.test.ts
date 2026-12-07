import test from 'node:test';
import assert from 'node:assert/strict';
import { costOf, geminiModel } from './gemini.ts';

const price = { in: 1.5, out: 7.5 };

test('cost counts input + tool-use as input, output + thoughts as output', () => {
  assert.equal(costOf(price, { total_input_tokens: 1000, total_output_tokens: 100, total_thought_tokens: 50 }), 2625);
  assert.equal(costOf(price, { total_input_tokens: 500, total_tool_use_tokens: 500 }), 1500);
});

test('missing usage costs 10_000; fractions round up', () => {
  assert.equal(costOf(price), 10_000);
  assert.equal(costOf(price, { total_output_tokens: 5 }), 10_000); // no input count: still a guess, never 0
  assert.equal(costOf({ in: 0.3, out: 2.5 }, { total_input_tokens: 1 }), 1);
});

test('an unpriced model name throws', () => {
  assert.throws(() => geminiModel('nope', async () => {}));
});
