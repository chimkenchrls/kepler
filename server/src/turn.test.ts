import test from 'node:test';
import assert from 'node:assert/strict';
import { chatTurn, homeLine } from './turn.ts';
import type { Model, Step } from './turn.ts';
import type { Summary } from '../../src/orbi/protocol.ts';

const summary = { date: '2026-12-05', name: null, cycle: 'allowance' } as unknown as Summary;
const call = (id: string, name: string, args: object): Step => ({ type: 'function_call', id, name, arguments: args });
const fake = (...replies: Step[][]) => {
  const inputs: Step[][] = [];
  const model: Model = async ({ input }) => {
    inputs.push(input);
    return { steps: replies[Math.min(inputs.length - 1, replies.length - 1)] };
  };
  return { model, inputs };
};

test('message becomes a user_input with the summary', async () => {
  const { model, inputs } = fake([{ type: 'model_output', content: [{ type: 'text', text: 'yo' }] }]);
  await chatTurn(model, { history: [], summary, message: 'hello' });
  const last = inputs[0].at(-1) as { type: string; content: { text: string }[] };
  assert.equal(last.type, 'user_input');
  assert.equal(last.content[0].text, 'Numbers now (pesos): ' + JSON.stringify(summary) + '\n\nhello');
});

test('reply call becomes a reply turn and history is completed', async () => {
  const { model } = fake([call('c1', 'reply', { text: 'Hi', mood: 'cheeky' })]);
  const r = await chatTurn(model, { history: [], summary, message: 'x' });
  assert.deepEqual(r.turn, { type: 'reply', text: 'Hi', mood: 'cheeky' });
  assert.deepEqual(r.history.at(-1), {
    type: 'function_result', name: 'reply', call_id: 'c1', result: [{ type: 'text', text: 'shown to the user' }],
  });
});

test('bad mood becomes happy; propose without entries becomes reply', async () => {
  let r = await chatTurn(fake([call('c1', 'reply', { text: 'Hi', mood: 'grumpy' })]).model, { history: [], summary, message: 'x' });
  assert.deepEqual(r.turn, { type: 'reply', text: 'Hi', mood: 'happy' });
  r = await chatTurn(fake([call('c1', 'propose_entries', { text: 'Hm', mood: 'thinking', entries: [] })]).model, { history: [], summary, message: 'x' });
  assert.deepEqual(r.turn, { type: 'reply', text: 'Hm', mood: 'thinking' });
});

test('propose with entries is a propose turn', async () => {
  const entries = [{ kind: 'expense', amount: 50, date: '2026-12-05', account: 'Cash' }];
  const r = await chatTurn(fake([call('c1', 'propose_entries', { text: 'Ok', mood: 'happy', entries })]).model, { history: [], summary, message: 'x' });
  assert.deepEqual(r.turn, { type: 'propose', text: 'Ok', mood: 'happy', entries });
});

test('lookup calls are returned, and their results go back as function_result', async () => {
  const args = { from: '2026-12-01', to: '2026-12-05' };
  const first = await chatTurn(fake([call('f1', 'find_entries', args)]).model, { history: [], summary, message: 'x' });
  assert.deepEqual(first.turn, { type: 'lookup', calls: [{ callId: 'f1', name: 'find_entries', args }] });
  const { model, inputs } = fake([{ type: 'model_output', content: [{ type: 'text', text: 'done' }] }]);
  await chatTurn(model, { history: first.history, summary, results: [{ callId: 'f1', name: 'find_entries', result: [1] }] });
  assert.deepEqual(inputs[0].at(-1), {
    type: 'function_result', name: 'find_entries', call_id: 'f1', result: [{ type: 'text', text: '[1]' }],
  });
});

const texts = (input: Step[]) => input.filter((s) => s.type === 'user_input').map((s) => (s.content as { text: string }[])[0].text);
const numbers = (s: Summary) => 'Numbers now (pesos): ' + JSON.stringify(s) + '\n\n';

test('a new message drops the old numbers from earlier messages and keeps the words', async () => {
  const later = { ...summary, date: '2026-12-06' };
  const newest = { ...summary, date: '2026-12-07' };
  const { model, inputs } = fake([call('c1', 'reply', { text: 'Hi', mood: 'happy' })]);
  const typed = 'ulam 85\n\nload 50'; // a blank line of the user's own stays
  const first = await chatTurn(model, { history: [], summary, message: typed });
  const second = await chatTurn(model, { history: first.history, summary: later, message: 'two' });
  await chatTurn(model, { history: second.history, summary: newest, message: 'three' });
  assert.deepEqual(texts(inputs[1]), [typed, numbers(later) + 'two']);
  assert.deepEqual(texts(inputs[2]), [typed, 'two', numbers(newest) + 'three']);
  // only the user's messages change: the replies between them are sent back as they were
  const others = (steps: unknown[]) => (steps as Step[]).filter((s) => s.type !== 'user_input');
  assert.deepEqual(others(inputs[2]), others(second.history));
});

test('words that only look like the numbers stay', async () => {
  const typed = 'Numbers now (pesos): 500\n\nright?';
  const { model, inputs } = fake([call('c1', 'reply', { text: 'Hi', mood: 'happy' })]);
  const first = await chatTurn(model, { history: [], summary, message: typed });
  const second = await chatTurn(model, { history: first.history, summary, message: 'two' });
  await chatTurn(model, { history: second.history, summary, message: 'three' });
  assert.equal(texts(inputs[2])[0], typed);
});

test('a look-up keeps the numbers of the message it is answering, and only those', async () => {
  const args = { from: '2026-12-01', to: '2026-12-05' };
  const first = await chatTurn(fake([call('c1', 'reply', { text: 'Hi', mood: 'happy' })]).model, { history: [], summary, message: 'one' });
  const asked = await chatTurn(fake([call('f1', 'totals', args)]).model, { history: first.history, summary, message: 'two' });
  const { model, inputs } = fake([call('c2', 'reply', { text: 'Done', mood: 'happy' })]);
  await chatTurn(model, { history: asked.history, summary, results: [{ callId: 'f1', name: 'totals', result: [1] }] });
  assert.deepEqual(texts(inputs[0]), ['one', numbers(summary) + 'two']);
  assert.equal(inputs[0].at(-1)?.type, 'function_result');
});

test('odd history steps pass through untouched', async () => {
  const odd = [null, { type: 'user_input' }, { type: 'user_input', content: 'hi' }, { type: 'user_input', content: [null, { type: 'image' }] }];
  const { model, inputs } = fake([call('c1', 'reply', { text: 'Hi', mood: 'happy' })]);
  await chatTurn(model, { history: odd, summary, message: 'x' });
  assert.deepEqual(inputs[0].slice(0, -1), odd);
});

test('unknown function: model called twice', async () => {
  const { model, inputs } = fake([call('u1', 'nope', {})], [call('c2', 'reply', { text: 'ok', mood: 'happy' })]);
  const r = await chatTurn(model, { history: [], summary, message: 'x' });
  assert.equal(inputs.length, 2);
  assert.deepEqual(inputs[1].at(-1), {
    type: 'function_result', name: 'nope', call_id: 'u1', result: [{ type: 'text', text: '{"error":"unknown function"}' }],
  });
  assert.equal(r.turn.type, 'reply');
});

test('lookup mixed with an unknown call: history answers the unknown one', async () => {
  const args = { from: '2026-12-01', to: '2026-12-05' };
  const r = await chatTurn(fake([call('f1', 'totals', args), call('u1', 'nope', {})]).model, { history: [], summary, message: 'x' });
  assert.equal(r.turn.type, 'lookup');
  assert.deepEqual(r.history.at(-1), {
    type: 'function_result', name: 'nope', call_id: 'u1', result: [{ type: 'text', text: '{"error":"unknown function"}' }],
  });
});

test('unknown calls twice: history still answers the last unknown call', async () => {
  const { model } = fake([call('u1', 'nope', {})], [call('u2', 'nope', {})]);
  const r = await chatTurn(model, { history: [], summary, message: 'x' });
  assert.equal(r.turn.type, 'reply');
  assert.deepEqual(r.history.at(-1), {
    type: 'function_result', name: 'nope', call_id: 'u2', result: [{ type: 'text', text: '{"error":"unknown function"}' }],
  });
});

test('plain text becomes a reply; empty gets the fallback', async () => {
  let r = await chatTurn(fake([{ type: 'model_output', content: [{ type: 'text', text: 'a' }] }, { type: 'model_output', content: [{ type: 'text', text: 'b' }] }]).model, { history: [], summary, message: 'x' });
  assert.deepEqual(r.turn, { type: 'reply', text: 'ab', mood: 'happy' });
  r = await chatTurn(fake([{ type: 'thought' }]).model, { history: [], summary, message: 'x' });
  assert.deepEqual(r.turn, { type: 'reply', text: 'Sorry, I lost my train of thought.', mood: 'happy' });
});

test('homeLine returns text and mood', async () => {
  const h = await homeLine(fake([call('h', 'reply', { text: 'Go!', mood: 'celebrating' })]).model, summary);
  assert.deepEqual(h, { text: 'Go!', mood: 'celebrating' });
});

test('an empty reply text gets a fallback line', async () => {
  const r = await chatTurn(fake([call('c1', 'reply', { text: '  ', mood: 'happy' })]).model, { history: [], summary, message: 'x' });
  assert.deepEqual(r.turn, { type: 'reply', text: 'Hmm, I lost my words. Try again?', mood: 'happy' });
});

test('homeLine with empty text throws so the route answers 502 and nothing is cached', async () => {
  await assert.rejects(homeLine(fake([call('h', 'reply', { text: '', mood: 'happy' })]).model, summary));
});
