import { addDays, isValidDateKey, monthRange, type DateKey } from '@/lib/dates';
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
