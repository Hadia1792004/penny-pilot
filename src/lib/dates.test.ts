import {
  addDays,
  addMonths,
  formatDateLabel,
  formatMonthKey,
  formatMonthYear,
  formatShortDate,
  isValidDateKey,
  isValidMonthKey,
  monthKey,
  monthKeyRange,
  monthRange,
  parseDateKey,
  toDateKey,
  todayKey,
} from './dates';

describe('formatMonthYear', () => {
  it('formats a date as "Month YYYY"', () => {
    expect(formatMonthYear(new Date(2026, 10, 9))).toBe('November 2026');
  });

  it('handles the first and last months of the year', () => {
    expect(formatMonthYear(new Date(2025, 0, 1))).toBe('January 2025');
    expect(formatMonthYear(new Date(2025, 11, 31))).toBe('December 2025');
  });
});

describe('toDateKey / todayKey', () => {
  it('uses the local calendar date, zero-padded', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 10, 12, 23, 59, 59))).toBe('2026-11-12');
  });

  it('keeps a 1 a.m. local time on its own day (no UTC shift, DATABASE_DESIGN.md §7)', () => {
    expect(todayKey(new Date(2026, 10, 12, 1, 0))).toBe('2026-11-12');
  });

  it('todayKey defaults to now', () => {
    expect(todayKey()).toBe(toDateKey(new Date()));
  });
});

describe('parseDateKey / isValidDateKey', () => {
  it.each(['2000-01-01', '2024-02-29', '2026-11-12', '2026-12-31'])(
    'accepts the real date %s',
    (key) => {
      expect(isValidDateKey(key)).toBe(true);
      expect(toDateKey(parseDateKey(key) ?? new Date(0))).toBe(key);
    },
  );

  it.each([
    '2026-02-30',
    '2025-02-29',
    '2026-13-01',
    '2026-00-10',
    '2026-04-31',
    '2026-1-5',
    '26-11-12',
    '2026/11/12',
    ' 2026-11-12',
    '',
  ])('rejects %p', (key) => {
    expect(parseDateKey(key)).toBeNull();
    expect(isValidDateKey(key)).toBe(false);
  });

  it('returns local midnight', () => {
    const date = parseDateKey('2026-11-12');
    expect([date?.getHours(), date?.getMinutes()]).toEqual([0, 0]);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-11-12', -1, '2026-11-11'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2024-03-01', -1, '2024-02-29'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-01-01', -1, '2025-12-31'],
    ['2026-11-12', 0, '2026-11-12'],
    ['2026-11-12', 30, '2026-12-12'],
  ])('%s %p days → %s', (key, days, expected) => {
    expect(addDays(key, days)).toBe(expected);
  });

  it('throws for an invalid date', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
  });
});

describe('monthKey / monthRange', () => {
  it('gives the YYYY-MM month', () => {
    expect(monthKey(new Date(2026, 0, 31))).toBe('2026-01');
    expect(monthKey(new Date(2026, 10, 12))).toBe('2026-11');
  });

  it.each([
    [new Date(2026, 10, 12), '2026-11-01', '2026-12-01'],
    [new Date(2026, 11, 31), '2026-12-01', '2027-01-01'],
    [new Date(2024, 1, 29), '2024-02-01', '2024-03-01'],
    [new Date(2026, 0, 1), '2026-01-01', '2026-02-01'],
  ])('the month of %p is [%s, %s)', (date, start, endExclusive) => {
    expect(monthRange(date)).toEqual({ start, endExclusive });
  });
});

describe('isValidMonthKey (DATABASE_DESIGN.md §4.3.1)', () => {
  it.each(['2026-01', '2026-12', '2024-02'])('accepts %s', (key) => {
    expect(isValidMonthKey(key)).toBe(true);
  });

  it.each([
    '2026-1',
    '2026-13',
    '2026-00',
    '2026-01-01',
    '2026/01',
    '202601',
    '2026-01 ',
    '+2026-01',
    '12026-01',
    'abcd-ef',
    '',
  ])('rejects %p', (key) => {
    expect(isValidMonthKey(key)).toBe(false);
  });

  it('accepts what monthKey produces', () => {
    expect(isValidMonthKey(monthKey(new Date(2026, 10, 14)))).toBe(true);
  });
});

describe('monthKeyRange', () => {
  it.each([
    ['2026-11', '2026-11-01', '2026-12-01'],
    ['2026-12', '2026-12-01', '2027-01-01'],
    ['2024-02', '2024-02-01', '2024-03-01'],
    ['2000-01', '2000-01-01', '2000-02-01'],
  ])('%s is [%s, %s)', (key, start, endExclusive) => {
    expect(monthKeyRange(key)).toEqual({ start, endExclusive });
  });

  it.each(['2026-13', '2026-1', ''])('throws for %p', (key) => {
    expect(() => monthKeyRange(key)).toThrow(RangeError);
  });
});

describe('addMonths', () => {
  it.each([
    ['2026-11', -1, '2026-10'],
    ['2026-01', -1, '2025-12'],
    ['2026-12', 1, '2027-01'],
    ['2026-11', 0, '2026-11'],
    ['2026-11', -23, '2024-12'],
    ['2000-01', 12, '2001-01'],
  ])('%s %p months → %s', (key, months, expected) => {
    expect(addMonths(key, months)).toBe(expected);
  });

  it('throws for an invalid month', () => {
    expect(() => addMonths('2026-13', 1)).toThrow(RangeError);
  });
});

describe('formatMonthKey', () => {
  it.each([
    ['2026-11', 'November 2026'],
    ['2000-01', 'January 2000'],
    ['2025-12', 'December 2025'],
  ])('%s → %s', (key, expected) => {
    expect(formatMonthKey(key)).toBe(expected);
  });

  it('throws for an invalid month', () => {
    expect(() => formatMonthKey('November')).toThrow(RangeError);
  });
});

describe('formatDateLabel (DATABASE_DESIGN.md §7)', () => {
  const today = '2026-11-12';

  it('shows Today and Yesterday, also across month and year ends', () => {
    expect(formatDateLabel('2026-11-12', today)).toBe('Today');
    expect(formatDateLabel('2026-11-11', today)).toBe('Yesterday');
    expect(formatDateLabel('2026-01-01', '2026-01-02')).toBe('Yesterday');
    expect(formatDateLabel('2025-12-31', '2026-01-01')).toBe('Yesterday');
  });

  it('shows "Tue, 3 Nov" in the current year', () => {
    expect(formatDateLabel('2026-11-03', today)).toBe('Tue, 3 Nov');
    expect(formatDateLabel('2026-01-01', today)).toBe('Thu, 1 Jan');
  });

  it('shows "3 Nov 2025" in another year', () => {
    expect(formatDateLabel('2025-11-03', today)).toBe('3 Nov 2025');
    expect(formatDateLabel('2000-01-01', today)).toBe('1 Jan 2000');
  });

  it('defaults today to the device date', () => {
    expect(formatDateLabel(todayKey())).toBe('Today');
  });

  it('returns an invalid key unchanged instead of a wrong date', () => {
    expect(formatDateLabel('2026-02-30', today)).toBe('2026-02-30');
  });

  it('still labels a date when "today" itself is invalid', () => {
    expect(formatDateLabel('2026-11-03', 'not-a-date')).toBe('3 Nov 2026');
  });
});

describe('formatShortDate (D-66)', () => {
  it('shows day, short month and year', () => {
    expect(formatShortDate('2026-10-01')).toBe('1 Oct 2026');
    expect(formatShortDate('2024-02-29')).toBe('29 Feb 2024');
    expect(formatShortDate('2000-01-01')).toBe('1 Jan 2000');
  });

  it('returns an invalid key unchanged', () => {
    expect(formatShortDate('2026-02-30')).toBe('2026-02-30');
  });
});
