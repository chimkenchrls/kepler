import { cleanName, resolveScheme, shouldLock } from './prefs';

test('resolveScheme', () => {
  expect(resolveScheme(null, 'light')).toBe('dark');        // missing → dark, whatever the phone says
  expect(resolveScheme('light', 'dark')).toBe('light');
  expect(resolveScheme('system', 'light')).toBe('light');
  expect(resolveScheme('system', null)).toBe('dark');
  expect(resolveScheme('system', undefined)).toBe('dark');
  expect(resolveScheme('purple', 'light')).toBe('dark');    // garbage → dark
});
test('cleanName', () => {
  expect(cleanName('  Charles ')).toBe('Charles');
  expect(cleanName('   ')).toBeNull();
  expect(cleanName('')).toBeNull();
  expect(cleanName('X'.repeat(31))).toBe('X'.repeat(30));
  expect(cleanName('juan dela cruz')).toBe('Juan Dela Cruz');
});
test('shouldLock', () => {
  const on = { lockOn: true, hasScreenLock: true, coldStart: false, awayMs: 0 };
  expect(shouldLock({ ...on, coldStart: true })).toBe(true);
  expect(shouldLock({ ...on, awayMs: 60_000 })).toBe(true);
  expect(shouldLock({ ...on, awayMs: 59_999 })).toBe(false);
  expect(shouldLock({ ...on, coldStart: true, hasScreenLock: false })).toBe(false); // restored on a phone with no lock
  expect(shouldLock({ ...on, coldStart: true, lockOn: false })).toBe(false);
});
