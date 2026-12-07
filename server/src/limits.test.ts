import test from 'node:test';
import assert from 'node:assert/strict';
import { createLimits, memoryStore } from './limits.ts';
import type { Kind } from './limits.ts';

const at = (iso: string) => () => new Date(iso);
const mk = (iso = '2026-12-05T10:00:10Z') => {
  let t = new Date(iso);
  const l = createLimits(memoryStore(), () => t);
  return { l, go: (iso: string) => { t = new Date(iso); } };
};
const reason = async (l: ReturnType<typeof createLimits>, kind: Kind, id = 'a') => {
  const s = await l.start(id, kind);
  return s.ok ? 'ok' : s.reason;
};

test('21st request in a minute is refused', async () => {
  const { l } = mk();
  for (let i = 0; i < 20; i++) assert.equal(await reason(l, 'lookup'), 'ok');
  assert.equal(await reason(l, 'lookup'), 'minute');
});

test('30 messages a month, then refused; a new Manila month resets', async () => {
  const { l, go } = mk('2026-12-05T10:00:00Z');
  for (let i = 1; i <= 30; i++) {
    go(`2026-12-05T10:${String(i).padStart(2, '0')}:00Z`); // a new minute each time
    const s = await l.start('a', 'message');
    assert.ok(s.ok);
    assert.deepEqual(s.ok && s.messages, { left: 30 - i, of: 30 });
  }
  const s = await l.start('a', 'message');
  assert.deepEqual(s, { ok: false, reason: 'messages', messages: { left: 0, of: 30 } });
  go('2026-12-31T15:59:00Z');
  assert.equal(await reason(l, 'message'), 'messages');
  go('2026-12-31T16:00:00Z'); // Jan 1 in Manila
  assert.equal(await reason(l, 'message'), 'ok');
});

test('read and lookup use no message; read is refused with none left, lookup is not', async () => {
  const { l, go } = mk();
  const first = await l.start('a', 'read');
  assert.deepEqual(first.ok && first.messages, { left: 30, of: 30 });
  await l.start('a', 'lookup');
  for (let i = 0; i < 30; i++) { go(`2026-12-05T11:${String(i).padStart(2, '0')}:00Z`); await l.start('a', 'message'); }
  assert.equal(await reason(l, 'read'), 'messages');
  assert.equal(await reason(l, 'lookup'), 'ok');
});

test('giveBack returns the message, even in the next month', async () => {
  const { l, go } = mk('2026-12-31T15:59:00Z');
  const s = await l.start('a', 'message');
  assert.ok(s.ok);
  go('2026-12-31T16:00:00Z');
  await s.giveBack();
  go('2026-12-31T15:59:30Z');
  const again = await l.start('a', 'lookup');
  assert.deepEqual(again.ok && again.messages, { left: 30, of: 30 });
});

test('a lookup gives back the message it follows; with none used it gives back nothing', async () => {
  const { l } = mk();
  assert.ok((await l.start('a', 'message')).ok);
  const lookup = await l.start('a', 'lookup');
  assert.ok(lookup.ok);
  await lookup.giveBack();
  const again = await l.start('a', 'read');
  assert.deepEqual(again.ok && again.messages, { left: 30, of: 30 });
  const none = await l.start('b', 'lookup');
  assert.ok(none.ok);
  await none.giveBack();
  const b = await l.start('b', 'read');
  assert.deepEqual(b.ok && b.messages, { left: 30, of: 30 });
});

test('one line a day, using no message; giveBack frees it', async () => {
  const { l, go } = mk();
  const first = await l.start('a', 'line');
  assert.deepEqual(first.ok && first.messages, { left: 30, of: 30 });
  assert.equal(await reason(l, 'line'), 'line');
  go('2026-12-05T16:00:00Z'); // next Manila day
  assert.equal(await reason(l, 'line'), 'ok');
  const g = await l.start('b', 'line');
  assert.ok(g.ok);
  await g.giveBack();
  assert.equal(await reason(l, 'line', 'b'), 'ok');
});

test('the month budget refuses every kind until next month', async () => {
  const { l, go } = mk();
  await l.spend(5_000_000);
  for (const k of ['message', 'lookup', 'read', 'line'] as Kind[]) assert.equal(await reason(l, k, k), 'budgetMonth');
  go('2027-01-01T00:00:00Z');
  assert.equal(await reason(l, 'message'), 'ok');
});

test('the day budget refuses until the next Manila day', async () => {
  const { l, go } = mk();
  await l.spend(1_000_000);
  assert.equal(await reason(l, 'message'), 'budgetDay');
  go('2026-12-05T16:00:00Z');
  assert.equal(await reason(l, 'message'), 'ok');
});
