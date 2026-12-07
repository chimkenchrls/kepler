import { listAlerts } from './alerts';
import type { Daily } from './daily';

const ok: Daily = { state: 'ok', today: 30000, spent: 0, left: 30000, daysLeft: 3, next: '2026-12-05' };
const none = { nudge: false, label: 'Today' };
const input = (o: Partial<Parameters<typeof listAlerts>[0]> = {}) => listAlerts({ daily: ok, kind: 'allowance', over: [], backup: none, ...o });

describe('listAlerts', () => {
  test('a late allowance asks you to log it', () => {
    expect(input({ daily: { state: 'late', money: 0, next: '2026-12-01' } })).toMatchObject([
      { text: 'Your allowance is late. Log it when it comes.', href: '/entry' },
    ]);
  });

  test('setup opens Today’s number, naming the cycle kind', () => {
    expect(input({ daily: { state: 'setup' }, kind: 'salary' })).toMatchObject([{ text: 'Set when your last salary came.', href: '/settings/daily' }]);
  });

  test('no counted Accounts opens Accounts', () => {
    expect(input({ daily: { state: 'noPool' } })).toMatchObject([{ text: "Set at least one Account to Spending to see what's safe to spend.", href: '/accounts' }]);
  });

  test.each<Daily>([
    ok,
    { state: 'due', money: 0, next: '2026-12-02' },
    { state: 'empty', money: 0, daysLeft: 3, next: '2026-12-05' },
  ])('$state gives no today’s-number alert', (daily) => {
    expect(input({ daily })).toEqual([]);
  });

  test('one alert per over-limit line, in order', () => {
    expect(input({ over: [{ name: 'Food', over: 32000 }, { name: 'Everything else', over: 5000 }] })).toMatchObject([
      { text: 'Food is ₱320 over its limit.', href: '/budget' },
      { text: 'Everything else is ₱50 over its limit.', href: '/budget' },
    ]);
  });

  test('a Backup nudge opens Backup', () => {
    expect(input({ backup: { nudge: true, label: '9 days ago' } })).toMatchObject([
      { text: 'Back up your changes. Last Backup: 9 days ago.', href: '/settings/backup' },
    ]);
    expect(input({ backup: { nudge: false, label: '9 days ago' } })).toEqual([]);
  });

  test('all at once: today’s number, then over lines, then Backup, with unique keys', () => {
    const alerts = input({
      daily: { state: 'late', money: 0, next: '2026-12-01' },
      over: [{ name: 'Food', over: 32000 }, { name: 'Everything else', over: 5000 }],
      backup: { nudge: true, label: '9 days ago' },
    });
    expect(alerts.map((a) => a.href)).toEqual(['/entry', '/budget', '/budget', '/settings/backup']);
    expect(new Set(alerts.map((a) => a.key)).size).toBe(alerts.length);
  });
});

describe('update alert', () => {
  test('comes last and opens the download', () => {
    expect(input({ backup: { nudge: true, label: 'Today' }, update: '1.2.0' }).map((a) => a.key)).toEqual(['backup', 'update']);
    expect(input({ update: '1.2.0' })).toEqual([{
      key: 'update',
      text: 'Kepler 1.2.0 is out. Tap to download it, then install it over this one.',
      href: 'https://github.com/chimkenchrls/kepler/releases/latest/download/kepler.apk',
    }]);
  });
});
