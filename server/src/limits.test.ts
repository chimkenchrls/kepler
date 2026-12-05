import test from 'node:test';
import assert from 'node:assert/strict';
import { createLimits, memoryStore } from './limits.ts';

const at = (iso: string) => () => new Date(iso);

test('21st call in a minute is blocked', async () => {
  const l = createLimits(memoryStore(), at('2026-12-05T10:00:10Z'));
  for (let i = 0; i < 20; i++) assert.equal(await l.check('a'), 'ok');
  assert.equal(await l.check('a'), 'minute');
});

test('501st call in a month is blocked, a new month resets', async () => {
  let t = new Date('2026-12-05T10:00:00Z');
  const l = createLimits(memoryStore(), () => t, { perInstallMonth: 500, perInstallMinute: 1000, allDay: 100000 });
  for (let i = 0; i < 500; i++) assert.equal(await l.check('a'), 'ok');
  assert.equal(await l.check('a'), 'month');
  t = new Date('2027-01-02T10:00:00Z');
  assert.equal(await l.check('a'), 'ok');
});

test('3001st call in a day across installs is blocked', async () => {
  const l = createLimits(memoryStore(), at('2026-12-05T10:00:00Z'), { perInstallMonth: 500, perInstallMinute: 20, allDay: 3000 });
  for (let i = 0; i < 3000; i++) assert.equal(await l.check('id' + (i % 300)), 'ok', String(i));
  assert.equal(await l.check('other'), 'day');
});
