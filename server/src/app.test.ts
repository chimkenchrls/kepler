import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createApp } from './app.ts';
import { createLimits, memoryStore } from './limits.ts';
import type { Kind } from './limits.ts';
import type { Model } from './turn.ts';
import type { Summary } from '../../src/orbi/protocol.ts';

const summary = { date: '2026-12-05', name: null, cycle: 'allowance' } as unknown as Summary;
const id = '123e4567-e89b-42d3-a456-426614174000';
const reply: Model = async () => ({
  steps: [{ type: 'function_call', id: 'c1', name: 'reply', arguments: { text: 'Hi', mood: 'cheeky' } }],
});
type Reason = 'minute' | 'budgetMonth' | 'budgetDay' | 'messages' | 'line';
const MESSAGES = { left: 7, of: 30 };
const make = (model: Model = reply, refuse?: Reason, kinds: Kind[] = [], gave: number[] = []) =>
  createApp({
    model,
    limits: {
      start: async (_id, kind) => {
        kinds.push(kind);
        if (refuse) return { ok: false, reason: refuse, ...(refuse === 'messages' && { messages: { left: 0, of: 30 } }) };
        return { ok: true, messages: MESSAGES, giveBack: async () => { gave.push(1); } };
      },
      spend: async () => {},
    },
    appCheck: async () => true,
  });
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

test('refusals answer 429 with their text', async () => {
  const texts: Record<Reason, string> = {
    minute: 'Whoa, slow down a little. Try again in a minute.',
    budgetMonth: "I've used up my budget this month. I'm back on the 1st!",
    budgetDay: "I'm resting for today. Try again tomorrow.",
    messages: "That's all 30 messages for this month. I'm back on the 1st! You can still add entries with +.",
    line: 'One line a day.',
  };
  for (const [v, text] of Object.entries(texts)) {
    const r = await post(make(reply, v as Reason), '/chat', chat);
    assert.equal(r.status, 429);
    assert.deepEqual(await r.json(), v === 'messages' ? { text, messages: { left: 0, of: 30 } } : { text });
  }
});

test('a chat reply carries messages', async () => {
  const r = await post(make(), '/chat', chat);
  assert.deepEqual((await r.json() as { messages: unknown }).messages, MESSAGES);
});

test('each route passes its kind', async () => {
  const kinds: Kind[] = [];
  const app = make(readModel, undefined, kinds);
  await post(app, '/chat', chat);
  await post(app, '/chat', { history: [], summary, results: [] });
  await post(app, '/home-line', { summary });
  await post(app, '/read', read);
  assert.deepEqual(kinds, ['message', 'lookup', 'line', 'read']);
});

test('a throwing model is 502 and gives the message back once', async () => {
  const gave: number[] = [];
  const r = await post(make(async () => { throw new Error('boom'); }, undefined, [], gave), '/chat', chat);
  assert.equal(r.status, 502);
  assert.equal(gave.length, 1);
  assert.deepEqual(await r.json(), { text: "I can't think right now. Try again in a bit." });
});

test('a failed look-up round gives the message back', async () => {
  let calls = 0;
  const model: Model = async () => {
    if (++calls === 2) throw new Error('boom');
    return { steps: [{ type: 'function_call', id: 'f1', name: 'find_entries', arguments: { from: '2026-12-01', to: '2026-12-05' } }] };
  };
  const app = createApp({ model, limits: createLimits(memoryStore(), () => new Date('2026-12-05T10:00:00Z')), appCheck: async () => true });
  const first = await post(app, '/chat', chat);
  const { history } = await first.json() as { history: unknown[] };
  const results = [{ callId: 'f1', name: 'find_entries', result: [] }];
  assert.equal((await post(app, '/chat', { history, summary, results })).status, 502);
  calls = 2; // the model answers normally again
  const next = await post(app, '/chat', chat);
  assert.deepEqual((await next.json() as { messages: unknown }).messages, { left: 29, of: 30 });
});

test('main refuses to start without a key', () => {
  const env = { ...process.env, GEMINI_API_KEY: '' };
  const r = spawnSync(process.execPath, ['src/main.ts'], { env, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /GEMINI_API_KEY/);
});

test('main refuses to start on Cloud Run without app certificates', () => {
  const env = { ...process.env, K_SERVICE: 'x', GEMINI_API_KEY: 'dummy', ORBI_APP_CERTS: '' };
  const r = spawnSync(process.execPath, ['src/main.ts'], { env, encoding: 'utf8', timeout: 10_000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ORBI_APP_CERTS/);
});

test('main refuses to start in production without app certificates', () => {
  const env = { ...process.env, NODE_ENV: 'production', K_SERVICE: '', GEMINI_API_KEY: 'dummy', ORBI_APP_CERTS: '' };
  const r = spawnSync(process.execPath, ['src/main.ts'], { env, encoding: 'utf8', timeout: 10_000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ORBI_APP_CERTS/);
});

test('app check: false is 403, a throw is 503, limits and model never called; the exact body, path and header reach it', async () => {
  const seen: unknown[] = [];
  let touched = 0;
  const mk = (appCheck: (r: any) => Promise<boolean>) => createApp({
    model: async () => { touched++; return reply({} as never); },
    limits: { start: async () => { touched++; throw new Error('no'); }, spend: async () => {} },
    appCheck,
  });
  const raw = JSON.stringify(chat);
  const send = (app: ReturnType<typeof mk>, headers: Record<string, string> = {}) =>
    app.request('/chat', { method: 'POST', headers: { 'x-install-id': id, ...headers }, body: raw });
  const no = await send(mk(async (r) => { seen.push(r); return false; }), { 'x-integrity-token': 'tok' });
  assert.equal(no.status, 403);
  assert.deepEqual(await no.json(), { text: 'Orbi only works in the official Kepler app, on a phone with Google Play.' });
  assert.deepEqual(seen, [{ token: 'tok', installId: id, path: '/chat', body: raw }]);
  const down = await send(mk(async () => { throw new Error('google'); }));
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), { text: "I can't check the app right now. Try again in a bit." });
  assert.equal(touched, 0);
  await send(mk(async (r) => { seen.push(r.token); return false; }));
  assert.equal(seen[1], '');
});

test('a counting error is 503 and the model is not called', async () => {
  let called = false;
  const app = createApp({
    model: async () => { called = true; return reply({} as never); },
    limits: { start: async () => { throw new Error('store down'); }, spend: async () => {} },
    appCheck: async () => true,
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
