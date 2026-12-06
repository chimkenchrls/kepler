import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createApp } from './app.ts';
import type { Model } from './turn.ts';
import type { Summary } from '../../src/orbi/protocol.ts';

const summary = { date: '2026-12-05', name: null, cycle: 'allowance' } as unknown as Summary;
const id = '123e4567-e89b-42d3-a456-426614174000';
const reply: Model = async () => ({
  steps: [{ type: 'function_call', id: 'c1', name: 'reply', arguments: { text: 'Hi', mood: 'cheeky' } }],
});
const make = (model: Model = reply, verdict: 'ok' | 'month' | 'minute' | 'day' = 'ok') =>
  createApp({ model, limits: { check: async () => verdict } });
const post = (app: ReturnType<typeof make>, path: string, body: unknown, headers: Record<string, string> = { 'x-install-id': id }) =>
  app.request(path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const chat = { history: [], summary, message: 'hello' };

test('health is ok', async () => {
  const r = await make().request('/health');
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'ok');
});

test('missing or non-UUID install id is 400', async () => {
  assert.equal((await post(make(), '/chat', chat, {})).status, 400);
  assert.equal((await post(make(), '/chat', chat, { 'x-install-id': 'nope' })).status, 400);
});

test('body checks are 400', async () => {
  const app = make();
  assert.equal((await post(app, '/chat', { ...chat, message: 'x'.repeat(2001) })).status, 400);
  assert.equal((await post(app, '/chat', { ...chat, history: new Array(201).fill({}) })).status, 400);
  assert.equal((await post(app, '/chat', { ...chat, results: new Array(11).fill({}) })).status, 400);
  assert.equal((await post(app, '/chat', { ...chat, history: ['x'.repeat(200_001)] })).status, 400);
  assert.equal((await post(app, '/chat', { message: 'no summary' })).status, 400);
  assert.equal((await post(app, '/home-line', {})).status, 400);
});

test('valid chat returns the turn', async () => {
  const r = await post(make(), '/chat', chat);
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json() as { turn: unknown }).turn, { type: 'reply', text: 'Hi', mood: 'cheeky' });
});

test('home-line returns a line', async () => {
  const r = await post(make(), '/home-line', { summary });
  assert.deepEqual(await r.json(), { text: 'Hi', mood: 'cheeky' });
});

test('limits answer 429 with their text', async () => {
  const texts = { month: "That's all my chats for this month. I'll be back on the 1st!", minute: 'Whoa, slow down a little. Try again in a minute.', day: "I'm resting for today. Try again tomorrow." };
  for (const [v, text] of Object.entries(texts)) {
    const r = await post(make(reply, v as 'month'), '/chat', chat);
    assert.equal(r.status, 429);
    assert.deepEqual(await r.json(), { text });
  }
});

test('a throwing model is 502', async () => {
  const r = await post(make(async () => { throw new Error('boom'); }), '/chat', chat);
  assert.equal(r.status, 502);
  assert.deepEqual(await r.json(), { text: "I can't think right now. Try again in a bit." });
});

test('main refuses to start without a key', () => {
  const env = { ...process.env, GEMINI_API_KEY: '' };
  const r = spawnSync(process.execPath, ['src/main.ts'], { env, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /GEMINI_API_KEY/);
});

test('a counting error is 503 and the model is not called', async () => {
  let called = false;
  const app = createApp({
    model: async () => { called = true; return reply({} as never); },
    limits: { check: async () => { throw new Error('store down'); } },
  });
  const r = await post(app as ReturnType<typeof make>, '/chat', chat);
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { text: "I can't count right now. Try again in a bit." });
  assert.equal(called, false);
});

const readModel: Model = async () => ({
  steps: [{ type: 'function_call', id: 'r1', name: 'read', arguments: { text: 'GCash payment: ₱250 to Jollibee' } }],
});
const read = { kind: 'photo', mimeType: 'image/jpeg', data: 'QUJD' };

test('read returns the text', async () => {
  const r = await post(make(readModel), '/read', read);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { text: 'GCash payment: ₱250 to Jollibee' });
});

test('read accepts bodies over the chat cap', async () => {
  assert.equal((await post(make(readModel), '/read', { ...read, data: 'A'.repeat(300_000) })).status, 200);
});

test('read refuses bodies over 10 MB', async () => {
  const r = await post(make(readModel), '/read', { ...read, data: 'A'.repeat(10_000_001) });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { text: 'That request is too big.' });
});

test('read refuses unknown kinds and types', async () => {
  const app = make(readModel);
  assert.equal((await post(app, '/read', { ...read, kind: 'video' })).status, 400);
  const r = await post(app, '/read', { ...read, mimeType: 'application/pdf' });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { text: 'I can only read photos and voice notes.' });
  assert.equal((await post(app, '/read', { ...read, kind: 'voice' })).status, 400);
  assert.equal((await post(app, '/read', { ...read, data: '' })).status, 400);
});

test('read is limited like chat', async () => {
  const r = await post(make(readModel, 'minute'), '/read', read);
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), { text: 'Whoa, slow down a little. Try again in a minute.' });
});

test('a declared size over the cap is refused before the body is read', async () => {
  const r = await make().request('/chat', { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': '200001', 'x-install-id': id }, body: JSON.stringify(chat) });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { text: 'That request is too big.' });
});
