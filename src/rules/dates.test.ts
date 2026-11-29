import { addDays, addMonths, dayLabel, isFuture, monthLabel, monthOf, monthRange, today } from './dates';

describe('today', () => {
  test('is the phone’s local calendar date, ending at midnight', () => {
    expect(today(new Date(2026, 10, 28, 0, 0))).toBe('2026-11-28');
    expect(today(new Date(2026, 10, 28, 23, 59))).toBe('2026-11-28');
    expect(today(new Date(2026, 0, 5, 12, 0))).toBe('2026-01-05');
  });
});

describe('addDays', () => {
  test('steps across month and year ends', () => {
    expect(addDays('2026-11-28', -1)).toBe('2026-11-27');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // leap year
  });
});

describe('isFuture', () => {
  test('is true only after today', () => {
    expect(isFuture('2026-11-29', '2026-11-28')).toBe(true);
    expect(isFuture('2027-01-01', '2026-12-31')).toBe(true);
    expect(isFuture('2026-11-28', '2026-11-28')).toBe(false);
    expect(isFuture('2025-12-31', '2026-11-28')).toBe(false);
  });
});

describe('monthOf', () => {
  test('is the calendar month a date belongs to', () => {
    expect(monthOf('2026-11-01')).toBe('2026-11');
    expect(monthOf('2026-11-30')).toBe('2026-11');
    expect(monthOf('2027-01-01')).toBe('2027-01');
  });
});

describe('monthRange', () => {
  test('is the first and last date of the month, for date BETWEEN start AND end', () => {
    expect(monthRange('2026-11')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(monthRange('2026-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(monthRange('2027-02')).toEqual({ start: '2027-02-01', end: '2027-02-28' });
    expect(monthRange('2028-02')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  });
});

describe('dayLabel', () => {
  test('is Today, Yesterday, or the short month and day', () => {
    expect(dayLabel('2026-11-28', '2026-11-28')).toBe('Today');
    expect(dayLabel('2026-11-27', '2026-11-28')).toBe('Yesterday');
    expect(dayLabel('2026-11-26', '2026-11-28')).toBe('Nov 26');
    expect(dayLabel('2026-11-30', '2026-12-01')).toBe('Yesterday'); // across a month end
    expect(dayLabel('2025-12-31', '2026-01-01')).toBe('Yesterday'); // across a year end
    expect(dayLabel('2026-01-05', '2026-11-28')).toBe('Jan 5');
  });
});

describe('monthLabel', () => {
  test('is the short month and year', () => {
    expect(monthLabel('2026-11')).toBe('Nov 2026');
    expect(monthLabel('2027-01')).toBe('Jan 2027');
  });
});

describe('addMonths', () => {
  test('steps across year ends', () => {
    expect(addMonths('2026-11', 1)).toBe('2026-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});
