// Dates are 'YYYY-MM-DD' text in the phone's local calendar (ADR 0001), so they sort and compare as text.

const pad = (n: number) => String(n).padStart(2, '0');

/** The phone's local calendar date; a day ends at midnight. */
export function today(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The date as a local Date at noon, so a daylight-saving shift can't move it to another day. */
export function toLocalDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** The date `days` days later (negative goes back). */
export function addDays(date: string, days: number): string {
  const d = toLocalDate(date);
  d.setDate(d.getDate() + days);
  return today(d);
}

/** True for a date after today. Planned spending isn't logged as real. */
export function isFuture(date: string, todayDate: string): boolean {
  return date > todayDate;
}

/** The calendar month ('YYYY-MM') a date counts toward. */
/** A valid YYYY-MM, e.g. from a link's `month` param. */
export function isMonth(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** The first and last date of a month ('YYYY-MM'), both inclusive. */
export function monthRange(month: string): { start: string; end: string } {
  const start = `${month}-01`;
  const [y, m] = month.split('-').map(Number);
  return { start, end: addDays(today(new Date(y, m, 1, 12)), -1) }; // the day before next month's 1st
}

// By hand, not Intl: the phone's JavaScript engine and Node (tests) may format differently.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A date as Nov 26. */
export function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

/** A month ('YYYY-MM') as Nov 2026. */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** The month `months` months later (negative goes back). */
export function addMonths(month: string, months: number): string {
  const [y, m] = month.split('-').map(Number);
  return monthOf(today(new Date(y, m - 1 + months, 1, 12)));
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** A month ('YYYY-MM') as its full name: November. */
export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1];
}

/** The mono day header in a list: TODAY 29.11, YESTERDAY 28.11, FRI 27.11. */
export function dayStamp(date: string, todayDate: string): string {
  const day = date === todayDate ? 'TODAY' : date === addDays(todayDate, -1) ? 'YESTERDAY' : WEEKDAYS[toLocalDate(date).getDay()];
  return `${day} ${date.slice(8, 10)}.${date.slice(5, 7)}`;
}

/** The weekday and full date: SUN · 29.11.2026. */
export function dateStamp(date: string): string {
  return `${WEEKDAYS[toLocalDate(date).getDay()]} · ${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
}

/** The Home title: "Good morning, Charles!" Morning from 5 AM, afternoon from noon, evening from 6 PM. */
export function greeting(name: string, now: Date = new Date()): string {
  const hour = now.getHours();
  const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
  return name ? `Good ${part}, ${name}!` : `Good ${part}!`;
}
