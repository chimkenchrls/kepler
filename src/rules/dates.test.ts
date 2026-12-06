import { addDays, addMonths, dateStamp, dayStamp, greeting, isFuture, isMonth, monthLabel, monthName, monthOf, monthRange, today } from './dates';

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

describe('dayStamp', () => {
  test('a mono day header: TODAY, YESTERDAY, else the weekday, then dd.mm', () => {
    expect(dayStamp('2026-11-29', '2026-11-29')).toBe('TODAY 29.11');
    expect(dayStamp('2026-11-28', '2026-11-29')).toBe('YESTERDAY 28.11');
    expect(dayStamp('2026-11-27', '2026-11-29')).toBe('FRI 27.11');
    expect(dayStamp('2026-11-02', '2026-11-29')).toBe('MON 02.11');
  });

  test('yesterday across a month end', () => {
    expect(dayStamp('2026-11-30', '2026-12-01')).toBe('YESTERDAY 30.11');
  });
});

describe('dateStamp', () => {
  test('the weekday and full date, for the Home header', () => {
    expect(dateStamp('2026-11-29')).toBe('SUN · 29.11.2026');
    expect(dateStamp('2027-01-05')).toBe('TUE · 05.01.2027');
  });
});

describe('monthName', () => {
  test('the full month name, for a screen title', () => {
    expect(monthName('2026-11')).toBe('November');
    expect(monthName('2027-01')).toBe('January');
  });
});

describe('isMonth', () => {
  test('accepts YYYY-MM and refuses anything else', () => {
    expect(isMonth('2026-12')).toBe(true);
    expect(isMonth('2026-13')).toBe(false);
    expect(isMonth('2026-00')).toBe(false);
    expect(isMonth('abc')).toBe(false);
    expect(isMonth(undefined)).toBe(false);
  });
});

describe('greeting', () => {
  test('follows the time of day, with the name when there is one', () => {
    expect(greeting('Charles', new Date(2026, 11, 6, 5, 0))).toBe('Good morning, Charles!');
    expect(greeting('Charles', new Date(2026, 11, 6, 11, 59))).toBe('Good morning, Charles!');
    expect(greeting('Charles', new Date(2026, 11, 6, 12, 0))).toBe('Good afternoon, Charles!');
    expect(greeting('Charles', new Date(2026, 11, 6, 17, 59))).toBe('Good afternoon, Charles!');
    expect(greeting('Charles', new Date(2026, 11, 6, 18, 0))).toBe('Good evening, Charles!');
    expect(greeting('Charles', new Date(2026, 11, 6, 4, 59))).toBe('Good evening, Charles!');
    expect(greeting('', new Date(2026, 11, 6, 9, 0))).toBe('Good morning!');
  });
});
