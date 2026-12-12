import { reminderNights } from './reminder';

const at = (s: string) => new Date(s); // local time
test('today not counted, before 9 PM: tonight first, with the streak', () => {
  const n = reminderNights(at('2026-12-12T15:00'), false, 12);
  expect(n.map((x) => x.date)).toEqual(['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
  expect(n[0]).toMatchObject({ title: 'Keep your 12-day streak', body: "Log today's spending." });
  expect(n[1]).toMatchObject({ title: 'Did you log your spending today?', body: 'Tap to open Kepler.' });
});
test('today counted: starts tomorrow, with the streak', () => {
  const n = reminderNights(at('2026-12-12T15:00'), true, 13);
  expect(n[0]).toMatchObject({ date: '2026-12-13', title: 'Keep your 13-day streak' });
  expect(n).toHaveLength(7);
});
test('not counted, after 9 PM: starts tomorrow, plain text', () => {
  const n = reminderNights(at('2026-12-12T22:00'), false, 12);
  expect(n[0]).toMatchObject({ date: '2026-12-13', title: 'Did you log your spending today?' });
});
test('no streak: plain text', () => {
  expect(reminderNights(at('2026-12-12T15:00'), false, 0)[0].title).toBe('Did you log your spending today?');
});
test('runs past the year end', () => {
  expect(reminderNights(at('2026-12-28T10:00'), false, 0).at(-1)!.date).toBe('2027-01-03');
});
