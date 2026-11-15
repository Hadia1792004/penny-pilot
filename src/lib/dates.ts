/**
 * Calendar helpers on the device's local date (DATABASE_DESIGN.md §7, UI_UX_AND_BRANDING.md §7).
 * Dates are stored and compared as local `YYYY-MM-DD` text, so a time-zone shift can never move a
 * transaction to another day. Pure functions only; "today" is passed in or taken from
 * `new Date()` at the edge.
 */

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A local calendar date as `YYYY-MM-DD`, e.g. `2026-11-12`. */
export type DateKey = string;

const pad = (value: number) => String(value).padStart(2, '0');

/** "November 2026" for the given date, using the device's local calendar. */
export function formatMonthYear(date: Date): string {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/** The local calendar date of `date` as `YYYY-MM-DD`. */
export function toDateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today on the device, as `YYYY-MM-DD`. */
export function todayKey(now: Date = new Date()): DateKey {
  return toDateKey(now);
}

/**
 * The local midnight of a `YYYY-MM-DD` date, or `null` if the text is not a real calendar date
 * (e.g. `2026-02-30`, `2026-13-01`, `2026-1-5`).
 */
export function parseDateKey(key: string): Date | null {
  const match = DATE_KEY_PATTERN.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  // `new Date` rolls invalid days over (Feb 30 → Mar 2); a real date keeps its parts.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function isValidDateKey(key: string): boolean {
  return parseDateKey(key) !== null;
}

/** `key` moved by `days` (negative = earlier). Throws for an invalid date key. */
export function addDays(key: DateKey, days: number): DateKey {
  const date = parseDateKey(key);
  if (!date) throw new RangeError(`Invalid date "${key}".`);
  // Building from parts (not adding milliseconds) stays correct across daylight-saving changes.
  return toDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

/** A calendar month as `YYYY-MM`, e.g. `2026-11` (budget months, DATABASE_DESIGN.md §4.3.1). */
export type MonthKey = string;

const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The month of a date as `YYYY-MM` (budget months, DATABASE_DESIGN.md §7). */
export function monthKey(date: Date): MonthKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** Exactly `YYYY-MM` with a month from 01 to 12 — the months SQLite's CHECK accepts (§4.3.1). */
export function isValidMonthKey(key: string): boolean {
  return MONTH_KEY_PATTERN.test(key);
}

/** The first day of month `key` as a local date. Throws for an invalid key. */
function monthStart(key: MonthKey): Date {
  if (!isValidMonthKey(key)) throw new RangeError(`Invalid month "${key}".`);
  return new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1);
}

/** The dates of month `key` as a half-open range, like `monthRange`. Throws for an invalid key. */
export function monthKeyRange(key: MonthKey): { start: DateKey; endExclusive: DateKey } {
  return monthRange(monthStart(key));
}

/** Month `key` moved by `months` (negative = earlier), across year ends. */
export function addMonths(key: MonthKey, months: number): MonthKey {
  const start = monthStart(key);
  return monthKey(new Date(start.getFullYear(), start.getMonth() + months, 1));
}

/** "November 2026" for month `key` (the Budgets month switcher, §5.6). */
export function formatMonthKey(key: MonthKey): string {
  return formatMonthYear(monthStart(key));
}

/** "November", or "Nov" with `style` 'short', for month `key` (Reports chart labels, D-87). */
export function formatMonthName(key: MonthKey, style: 'long' | 'short' = 'long'): string {
  const name = MONTH_NAMES[monthStart(key).getMonth()] ?? '';
  return style === 'short' ? name.slice(0, 3) : name;
}

/** "Monday", or "Mon" with `style` 'short', for date `key` (Reports chart labels, D-87). */
export function formatWeekday(key: DateKey, style: 'long' | 'short' = 'long'): string {
  const date = parseDateKey(key);
  if (!date) throw new RangeError(`Invalid date "${key}".`);
  return (style === 'short' ? WEEKDAY_SHORT : WEEKDAY_NAMES)[date.getDay()] ?? '';
}

/** The Monday of the week containing `key` (D-25: weeks run Monday–Sunday). Throws if invalid. */
export function weekStart(key: DateKey): DateKey {
  const date = parseDateKey(key);
  if (!date) throw new RangeError(`Invalid date "${key}".`);
  // getDay(): Sunday 0 … Saturday 6; days since Monday: Monday 0 … Sunday 6.
  return addDays(key, -((date.getDay() + 6) % 7));
}

/** Throws unless `monday` is a real date that falls on a Monday. */
function checkMonday(monday: DateKey): void {
  if (!isValidDateKey(monday) || weekStart(monday) !== monday) {
    throw new RangeError(`"${monday}" is not a Monday.`);
  }
}

/** The week starting on `monday` as a half-open range for SQL, like `monthRange`. */
export function weekRange(monday: DateKey): { start: DateKey; endExclusive: DateKey } {
  checkMonday(monday);
  return { start: monday, endExclusive: addDays(monday, 7) };
}

/** The seven dates of the week starting on `monday`, Monday first. */
export function weekDays(monday: DateKey): DateKey[] {
  checkMonday(monday);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** The week starting on `monday` moved by `weeks` (negative = earlier). */
export function addWeeks(monday: DateKey, weeks: number): DateKey {
  checkMonday(monday);
  return addDays(monday, weeks * 7);
}

/**
 * The Reports week label (§5.7, D-86): "9–15 Nov 2026"; across months "30 Nov – 6 Dec 2026";
 * across years "29 Dec 2025 – 4 Jan 2026".
 */
export function formatWeekRange(monday: DateKey): string {
  checkMonday(monday);
  const start = parseDateKey(monday);
  const end = parseDateKey(addDays(monday, 6));
  if (!start || !end) throw new RangeError(`Invalid week "${monday}".`);
  const month = (date: Date) => MONTH_NAMES[date.getMonth()]?.slice(0, 3) ?? '';
  if (start.getFullYear() !== end.getFullYear()) {
    return `${start.getDate()} ${month(start)} ${start.getFullYear()} – ${end.getDate()} ${month(end)} ${end.getFullYear()}`;
  }
  if (start.getMonth() !== end.getMonth()) {
    return `${start.getDate()} ${month(start)} – ${end.getDate()} ${month(end)} ${end.getFullYear()}`;
  }
  return `${start.getDate()}–${end.getDate()} ${month(end)} ${end.getFullYear()}`;
}

/**
 * The calendar month containing `date`, as a half-open range for SQL:
 * `date >= start AND date < endExclusive` (DATABASE_DESIGN.md §7).
 */
export function monthRange(date: Date): { start: DateKey; endExclusive: DateKey } {
  const year = date.getFullYear();
  const month = date.getMonth();
  return {
    start: toDateKey(new Date(year, month, 1)),
    endExclusive: toDateKey(new Date(year, month + 1, 1)),
  };
}

/**
 * Display label for a transaction date (DATABASE_DESIGN.md §7): "Today", "Yesterday", otherwise
 * "Tue, 3 Nov" in the current year or "3 Nov 2025" in another year. An invalid key is returned
 * unchanged rather than shown as a wrong date.
 */
export function formatDateLabel(key: DateKey, today: DateKey = todayKey()): string {
  const date = parseDateKey(key);
  if (!date) return key;
  if (key === today) return 'Today';
  if (isValidDateKey(today) && key === addDays(today, -1)) return 'Yesterday';
  const dayMonth = `${date.getDate()} ${MONTH_NAMES[date.getMonth()]?.slice(0, 3)}`;
  if (today.slice(0, 4) === key.slice(0, 4)) {
    return `${WEEKDAY_SHORT[date.getDay()]}, ${dayMonth}`;
  }
  return `${dayMonth} ${date.getFullYear()}`;
}

/**
 * A full short date, "1 Oct 2026", for custom date ranges (D-66). An invalid key is returned
 * unchanged rather than shown as a wrong date.
 */
export function formatShortDate(key: DateKey): string {
  const date = parseDateKey(key);
  if (!date) return key;
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]?.slice(0, 3)} ${date.getFullYear()}`;
}
