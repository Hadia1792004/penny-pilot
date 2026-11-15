import { addDays, formatShortDate, isValidDateKey, monthRange, type DateKey } from '@/lib/dates';
import type { TransactionType } from '@/lib/money';

/**
 * Transaction history filters (FR-HIS-02–07, UI_UX_AND_BRANDING.md §5.5) and their preparation
 * for the repository: pure functions, no SQL (the SQL is built in `transactionRepository.ts`,
 * D-65). Dates are the phone's local calendar; ranges are half-open, as everywhere
 * (DATABASE_DESIGN.md §7).
 */

/** A custom range from `start` to `end`, both days included. */
export type CustomRange = { start: DateKey; end: DateKey };

export type HistoryRange = 'thisMonth' | 'lastMonth' | 'last3Months' | 'allTime' | CustomRange;

export type HistorySort = 'newest' | 'oldest' | 'highest' | 'lowest';

export type HistoryFilters = {
  /** Text searched in notes and category names; blank = no search. */
  search: string;
  type: 'all' | TransactionType;
  /** Chosen categories; empty = every category. */
  categoryIds: number[];
  range: HistoryRange;
  sort: HistorySort;
};

/** Default view: everything, all time, newest first (§5.5). */
export const DEFAULT_HISTORY_FILTERS: HistoryFilters = {
  search: '',
  type: 'all',
  categoryIds: [],
  range: 'allTime',
  sort: 'newest',
};

/** The filters as the repository needs them: `null` means "no condition". */
export type HistoryQuery = {
  search: string | null;
  type: TransactionType | null;
  categoryIds: number[];
  start: DateKey | null;
  endExclusive: DateKey | null;
  sort: HistorySort;
};

/** A custom range is valid when both dates are real and the start is not after the end. */
export function isValidCustomRange(range: CustomRange): boolean {
  return isValidDateKey(range.start) && isValidDateKey(range.end) && range.start <= range.end;
}

/**
 * The dates of a range around `now`, or `null` for all time. "Last 3 months" is this calendar
 * month and the two before it (D-65), like "This month" and "Last month".
 */
export function resolveDateRange(
  range: HistoryRange,
  now: Date,
): { start: DateKey; endExclusive: DateKey } | null {
  const year = now.getFullYear();
  const month = now.getMonth();
  if (range === 'allTime') return null;
  if (range === 'thisMonth') return monthRange(now);
  if (range === 'lastMonth') return monthRange(new Date(year, month - 1, 1));
  if (range === 'last3Months') {
    return {
      start: monthRange(new Date(year, month - 2, 1)).start,
      endExclusive: monthRange(now).endExclusive,
    };
  }
  return { start: range.start, endExclusive: addDays(range.end, 1) };
}

/** Prepares valid filters for the repository; check a custom range with `isValidCustomRange`. */
export function toHistoryQuery(filters: HistoryFilters, now: Date): HistoryQuery {
  const search = filters.search.trim();
  const dates = resolveDateRange(filters.range, now);
  return {
    search: search === '' ? null : search,
    type: filters.type === 'all' ? null : filters.type,
    categoryIds: filters.categoryIds,
    start: dates?.start ?? null,
    endExclusive: dates?.endExclusive ?? null,
    sort: filters.sort,
  };
}

/** What a Reports category tap passes to Transactions as route parameters (TC-REP-08, D-89). */
export type CategoryPeriodParams = {
  categoryId?: string | string[];
  start?: string | string[];
  end?: string | string[];
};

/**
 * The filters for a Reports category tap: that category and the period's days, everything else
 * at the defaults (D-89). `null` unless the category is a positive whole number and the dates
 * form a valid custom range, so a malformed link changes nothing.
 */
export function filtersForCategoryPeriod(params: CategoryPeriodParams): HistoryFilters | null {
  const { categoryId, start, end } = params;
  if (typeof categoryId !== 'string' || typeof start !== 'string' || typeof end !== 'string') {
    return null;
  }
  const id = /^[1-9]\d*$/.test(categoryId) ? Number(categoryId) : NaN;
  if (!Number.isSafeInteger(id) || !isValidCustomRange({ start, end })) return null;
  return { ...DEFAULT_HISTORY_FILTERS, categoryIds: [id], range: { start, end } };
}

/** Labels of the preset ranges and the sorts, as shown in the filter sheet (§5.5). */
export const RANGE_LABELS = {
  thisMonth: 'This month',
  lastMonth: 'Last month',
  last3Months: 'Last 3 months',
  allTime: 'All time',
} as const;

export const SORT_LABELS: Record<HistorySort, string> = {
  newest: 'Newest',
  oldest: 'Oldest',
  highest: 'Highest amount',
  lowest: 'Lowest amount',
};

/** "This month", or a custom range as "1 Oct 2026 – 31 Oct 2026" (D-66). */
export function rangeLabel(range: HistoryRange): string {
  if (typeof range === 'object') {
    return `${formatShortDate(range.start)} – ${formatShortDate(range.end)}`;
  }
  return RANGE_LABELS[range];
}

/** A removable chip for one active filter; `without` is the filters after removing it. */
export type FilterChip = { key: string; label: string; without: HistoryFilters };

/**
 * The active filter chips (§5.5, D-66): the type (unless All), each chosen category and the date
 * range (unless All time). Search shows in its field and sort is not a filter, so neither is a
 * chip. The filter badge shows how many chips there are.
 */
export function activeFilterChips(
  filters: HistoryFilters,
  categoryName: (id: number) => string | undefined,
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.type !== 'all') {
    chips.push({
      key: 'type',
      label: filters.type === 'income' ? 'Income' : 'Expense',
      without: { ...filters, type: 'all' },
    });
  }
  for (const id of filters.categoryIds) {
    const name = categoryName(id);
    if (name === undefined) continue;
    chips.push({
      key: `category-${id}`,
      label: name,
      without: { ...filters, categoryIds: filters.categoryIds.filter((other) => other !== id) },
    });
  }
  if (filters.range !== 'allTime') {
    chips.push({
      key: 'range',
      label: rangeLabel(filters.range),
      without: { ...filters, range: 'allTime' },
    });
  }
  return chips;
}

/**
 * Keeps only the chosen categories of `type` (all of them for 'all'), so switching the type in
 * the sheet drops categories that could no longer match (D-66).
 */
export function keepCategoriesOfType(
  categoryIds: readonly number[],
  type: HistoryFilters['type'],
  categoryType: (id: number) => TransactionType | undefined,
): number[] {
  if (type === 'all') return [...categoryIds];
  return categoryIds.filter((id) => categoryType(id) === type);
}

/** A date section of the history; `date` is `null` for the single amount-sorted list (D-66). */
export type HistorySection<T> = { date: DateKey | null; netMinor: number | null; data: T[] };

/**
 * Groups date-sorted rows into one section per date, each with that day's net from SQL
 * (FR-HIS-01). Sorted by amount, the rows of a day are scattered, so they form one section
 * without a date (D-66). No money arithmetic here: the nets come from the database.
 */
export function groupHistory<T extends { date: DateKey }>(
  items: readonly T[],
  dailyNet: readonly { date: DateKey; netMinor: number }[],
  sort: HistorySort,
): HistorySection<T>[] {
  if (items.length === 0) return [];
  if (sort === 'highest' || sort === 'lowest') {
    return [{ date: null, netMinor: null, data: [...items] }];
  }
  const nets = new Map(dailyNet.map((day) => [day.date, day.netMinor]));
  const sections: HistorySection<T>[] = [];
  for (const item of items) {
    const last = sections.at(-1);
    if (last && last.date === item.date) {
      last.data.push(item);
    } else {
      sections.push({ date: item.date, netMinor: nets.get(item.date) ?? null, data: [item] });
    }
  }
  return sections;
}
