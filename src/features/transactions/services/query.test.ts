import {
  DEFAULT_HISTORY_FILTERS,
  isValidCustomRange,
  resolveDateRange,
  toHistoryQuery,
  type HistoryFilters,
} from './query';

/** History filter preparation (FR-HIS-05, D-65): local calendar, half-open ranges. */

// Local dates: months are 0-based in `new Date(year, month, day)`.
const NOV_13 = new Date(2026, 10, 13, 15, 30);
const JAN_2 = new Date(2027, 0, 2);
const MAR_31 = new Date(2024, 2, 31);

describe('resolveDateRange', () => {
  it('is null for all time', () => {
    expect(resolveDateRange('allTime', NOV_13)).toBeNull();
  });

  it('covers this calendar month', () => {
    expect(resolveDateRange('thisMonth', NOV_13)).toEqual({
      start: '2026-11-01',
      endExclusive: '2026-12-01',
    });
  });

  it('covers the previous calendar month, also across a year end (TC-HIS-06)', () => {
    expect(resolveDateRange('lastMonth', NOV_13)).toEqual({
      start: '2026-10-01',
      endExclusive: '2026-11-01',
    });
    expect(resolveDateRange('lastMonth', JAN_2)).toEqual({
      start: '2026-12-01',
      endExclusive: '2027-01-01',
    });
  });

  it('covers this month and the two before it for "Last 3 months" (D-65)', () => {
    expect(resolveDateRange('last3Months', NOV_13)).toEqual({
      start: '2026-09-01',
      endExclusive: '2026-12-01',
    });
    expect(resolveDateRange('last3Months', JAN_2)).toEqual({
      start: '2026-11-01',
      endExclusive: '2027-02-01',
    });
  });

  it('handles months of different lengths and leap years', () => {
    // 31 March: the month before is February (29 days in 2024), not "31 February".
    expect(resolveDateRange('lastMonth', MAR_31)).toEqual({
      start: '2024-02-01',
      endExclusive: '2024-03-01',
    });
  });

  it('includes both days of a custom range', () => {
    expect(resolveDateRange({ start: '2026-10-01', end: '2026-10-31' }, NOV_13)).toEqual({
      start: '2026-10-01',
      endExclusive: '2026-11-01',
    });
    expect(resolveDateRange({ start: '2024-02-29', end: '2024-02-29' }, NOV_13)).toEqual({
      start: '2024-02-29',
      endExclusive: '2024-03-01',
    });
  });
});

describe('isValidCustomRange (TC-HIS-07)', () => {
  it('accepts a start on or before the end', () => {
    expect(isValidCustomRange({ start: '2026-10-01', end: '2026-10-31' })).toBe(true);
    expect(isValidCustomRange({ start: '2026-10-01', end: '2026-10-01' })).toBe(true);
  });

  it('rejects a start after the end, and dates that do not exist', () => {
    expect(isValidCustomRange({ start: '2026-11-02', end: '2026-11-01' })).toBe(false);
    expect(isValidCustomRange({ start: '2026-02-30', end: '2026-03-01' })).toBe(false);
    expect(isValidCustomRange({ start: '2026-01-01', end: 'today' })).toBe(false);
  });
});

describe('toHistoryQuery', () => {
  it('turns the default view into "no conditions", newest first (§5.5)', () => {
    expect(toHistoryQuery(DEFAULT_HISTORY_FILTERS, NOV_13)).toEqual({
      search: null,
      type: null,
      categoryIds: [],
      start: null,
      endExclusive: null,
      sort: 'newest',
    });
  });

  it('trims the search, keeps the type and categories, and resolves the range', () => {
    const filters: HistoryFilters = {
      search: '  lunch ',
      type: 'expense',
      categoryIds: [1, 2],
      range: 'thisMonth',
      sort: 'oldest',
    };

    expect(toHistoryQuery(filters, NOV_13)).toEqual({
      search: 'lunch',
      type: 'expense',
      categoryIds: [1, 2],
      start: '2026-11-01',
      endExclusive: '2026-12-01',
      sort: 'oldest',
    });
  });

  it('treats a search of only spaces as no search', () => {
    expect(toHistoryQuery({ ...DEFAULT_HISTORY_FILTERS, search: '   ' }, NOV_13).search).toBeNull();
  });
});
