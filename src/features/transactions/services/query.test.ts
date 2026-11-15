import {
  activeFilterChips,
  DEFAULT_HISTORY_FILTERS,
  filtersForCategoryPeriod,
  groupHistory,
  isValidCustomRange,
  keepCategoriesOfType,
  rangeLabel,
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

describe('rangeLabel (D-66)', () => {
  it('names the presets and spells out a custom range', () => {
    expect(rangeLabel('last3Months')).toBe('Last 3 months');
    expect(rangeLabel({ start: '2026-10-01', end: '2026-10-31' })).toBe('1 Oct 2026 – 31 Oct 2026');
  });
});

describe('activeFilterChips (§5.5, D-66)', () => {
  const names: Record<number, string> = { 1: 'Food & Groceries', 2: 'Transportation' };
  const nameOf = (id: number) => names[id];

  it('has no chips for the default view; search and sort are not chips', () => {
    expect(
      activeFilterChips({ ...DEFAULT_HISTORY_FILTERS, search: 'lunch', sort: 'highest' }, nameOf),
    ).toEqual([]);
  });

  it('has one chip for the type, each category and the date range, in that order', () => {
    const filters: HistoryFilters = {
      search: '',
      type: 'expense',
      categoryIds: [2, 1],
      range: 'lastMonth',
      sort: 'newest',
    };

    expect(activeFilterChips(filters, nameOf).map((chip) => chip.label)).toEqual([
      'Expense',
      'Transportation',
      'Food & Groceries',
      'Last month',
    ]);
  });

  it('removes exactly its own filter', () => {
    const filters: HistoryFilters = {
      search: 'x',
      type: 'income',
      categoryIds: [1, 2],
      range: { start: '2026-10-01', end: '2026-10-31' },
      sort: 'oldest',
    };
    const [type, food, transport, range] = activeFilterChips(filters, nameOf);

    expect(type?.without).toEqual({ ...filters, type: 'all' });
    expect(food?.without).toEqual({ ...filters, categoryIds: [2] });
    expect(transport?.without).toEqual({ ...filters, categoryIds: [1] });
    expect(range?.without).toEqual({ ...filters, range: 'allTime' });
    expect(range?.label).toBe('1 Oct 2026 – 31 Oct 2026');
  });

  it('skips a category that no longer exists', () => {
    expect(activeFilterChips({ ...DEFAULT_HISTORY_FILTERS, categoryIds: [99] }, nameOf)).toEqual(
      [],
    );
  });
});

describe('keepCategoriesOfType (D-66)', () => {
  const types: Record<number, 'income' | 'expense'> = { 1: 'expense', 2: 'expense', 10: 'income' };
  const typeOf = (id: number) => types[id];

  it('keeps every category for All, and only the matching type otherwise', () => {
    expect(keepCategoriesOfType([1, 10], 'all', typeOf)).toEqual([1, 10]);
    expect(keepCategoriesOfType([1, 10, 2], 'expense', typeOf)).toEqual([1, 2]);
    expect(keepCategoriesOfType([1, 10], 'income', typeOf)).toEqual([10]);
  });
});

describe('groupHistory (FR-HIS-01, D-66)', () => {
  const row = (id: number, date: string) => ({ id, date });
  const items = [row(1, '2026-11-12'), row(2, '2026-11-12'), row(3, '2026-11-10')];
  const nets = [
    { date: '2026-11-12', netMinor: -75000 },
    { date: '2026-11-10', netMinor: 5000000 },
  ];

  it('makes one section per date with the net from SQL', () => {
    expect(groupHistory(items, nets, 'newest')).toEqual([
      { date: '2026-11-12', netMinor: -75000, data: [row(1, '2026-11-12'), row(2, '2026-11-12')] },
      { date: '2026-11-10', netMinor: 5000000, data: [row(3, '2026-11-10')] },
    ]);
  });

  it('makes one section without a date when sorted by amount', () => {
    expect(groupHistory(items, nets, 'highest')).toEqual([
      { date: null, netMinor: null, data: items },
    ]);
    expect(groupHistory(items, nets, 'lowest')).toHaveLength(1);
  });

  it('has no sections for no rows', () => {
    expect(groupHistory([], [], 'newest')).toEqual([]);
    expect(groupHistory([], [], 'highest')).toEqual([]);
  });

  it('leaves the net empty if SQL has none for a date', () => {
    expect(groupHistory([row(1, '2026-11-12')], [], 'oldest')[0]?.netMinor).toBeNull();
  });
});

describe('filtersForCategoryPeriod (TC-REP-08, D-89)', () => {
  it('filters by the category and the period, everything else at the defaults', () => {
    expect(
      filtersForCategoryPeriod({ categoryId: '5', start: '2026-11-01', end: '2026-11-15' }),
    ).toEqual({
      ...DEFAULT_HISTORY_FILTERS,
      categoryIds: [5],
      range: { start: '2026-11-01', end: '2026-11-15' },
    });
  });

  it('accepts a single-day period', () => {
    expect(
      filtersForCategoryPeriod({ categoryId: '1', start: '2026-11-09', end: '2026-11-09' })?.range,
    ).toEqual({ start: '2026-11-09', end: '2026-11-09' });
  });

  it.each([
    [{}],
    [{ categoryId: '5', start: '2026-11-01' }],
    [{ categoryId: '0', start: '2026-11-01', end: '2026-11-15' }],
    [{ categoryId: '-3', start: '2026-11-01', end: '2026-11-15' }],
    [{ categoryId: '2.5', start: '2026-11-01', end: '2026-11-15' }],
    [{ categoryId: 'food', start: '2026-11-01', end: '2026-11-15' }],
    [{ categoryId: '99999999999999999999', start: '2026-11-01', end: '2026-11-15' }],
    [{ categoryId: '5', start: '2026-02-30', end: '2026-03-15' }],
    [{ categoryId: '5', start: '2026-11-15', end: '2026-11-01' }],
    [{ categoryId: ['5', '6'], start: '2026-11-01', end: '2026-11-15' }],
  ])('ignores %o', (params) => {
    expect(filtersForCategoryPeriod(params)).toBeNull();
  });
});
