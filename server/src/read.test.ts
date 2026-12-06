import test from 'node:test';
import assert from 'node:assert/strict';
import { readMedia } from './read.ts';
import { READ_PHOTO, READ_TOOL, READ_VOICE } from './prompt.ts';
import type { Model, Step } from './turn.ts';

const read = (args: object): Step[] => [{ type: 'function_call', id: 'r1', name: 'read', arguments: args }];
const fake = (steps: Step[] = read({ text: 'ok' })) => {
  const seen: Parameters<Model>[0][] = [];
  const model: Model = async (req) => { seen.push(req); return { steps }; };
  return { model, seen };
};
type Input = { type: string; content: object[] };

test('voice goes to Gemini as inline audio with the voice instruction, no summary', async () => {
  const { model, seen } = fake();
  await readMedia(model, { kind: 'voice', mimeType: 'audio/m4a', data: 'QUJD' });
  assert.equal(seen[0].system, READ_VOICE);
  assert.deepEqual(seen[0].tools, [READ_TOOL]);
  const input = seen[0].input[0] as unknown as Input;
  assert.equal(input.type, 'user_input');
  assert.deepEqual(input.content.find((c) => 'data' in c), { type: 'audio', data: 'QUJD', mime_type: 'audio/m4a' });
  assert.ok(!JSON.stringify(seen[0].input).includes('Numbers now'));
});

test('photo goes as inline image with the photo instruction', async () => {
  const { model, seen } = fake();
  await readMedia(model, { kind: 'photo', mimeType: 'image/jpeg', data: 'QUJD' });
  assert.equal(seen[0].system, READ_PHOTO);
  const input = seen[0].input[0] as unknown as Input;
  assert.deepEqual(input.content.find((c) => 'data' in c), { type: 'image', data: 'QUJD', mime_type: 'image/jpeg' });
});

test('audio/mp4 and audio/x-m4a are sent as audio/m4a', async () => {
  for (const mimeType of ['audio/mp4', 'audio/x-m4a']) {
    const { model, seen } = fake();
    await readMedia(model, { kind: 'voice', mimeType, data: 'QUJD' });
    assert.ok(JSON.stringify(seen[0].input).includes('"mime_type":"audio/m4a"'));
  }
});

test('returns the read text, trimmed', async () => {
  const { model } = fake(read({ text: '  pamasahe 40  ' }));
  assert.deepEqual(await readMedia(model, { kind: 'voice', mimeType: 'audio/m4a', data: 'QUJD' }), { text: 'pamasahe 40' });
});

test('no read call or blank text gives empty text', async () => {
  const req = { kind: 'photo', mimeType: 'image/png', data: 'QUJD' } as const;
  assert.deepEqual(await readMedia(fake([]).model, req), { text: '' });
  assert.deepEqual(await readMedia(fake(read({ text: '   ' })).model, req), { text: '' });
});
