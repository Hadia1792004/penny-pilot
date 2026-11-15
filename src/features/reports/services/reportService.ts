import { EARLIEST_TRANSACTION_DATE } from '@/constants/limits';
import type { DbClient } from '@/db/client';
import {
  listExpenseTotalsByCategory,
  sumByTypeByMonth,
  sumByTypeInRange,
  sumExpensesByDay,
} from '@/db/repositories/transactionRepository';
import {
  addDays,
  addMonths,
  isValidDateKey,
  isValidMonthKey,
  monthKey,
  monthKeyRange,
  todayKey,
  weekDays,
  weekRange,
  weekStart,
  type DateKey,
  type MonthKey,
} from '@/lib/dates';
import { mulDivRound } from '@/lib/money';

/**
 * Reports (FR-REP-01–07, DATABASE_DESIGN.md §6.4, D-86): totals, the 6-month and daily series and
 * the category breakdown of a Monday–Sunday week or a calendar month, read in one database
 * transaction. Every amount is an SQL sum; the only arithmetic is net = income − expenses and
 * the integer category shares. No React or UI code.
 */

export type ReportErrorCode = 'INVALID_INPUT';

export class ReportError extends Error {
  readonly code: ReportErrorCode;

  constructor(code: ReportErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.name = 'ReportError';
    this.code = code;
  }
}

/** A Monday–Sunday week (identified by its Monday) or a calendar month (FR-REP-01). */
export type ReportPeriod = { kind: 'week'; monday: DateKey } | { kind: 'month'; month: MonthKey };

/** Earliest periods: the month and the week containing 1 January 2000 (D-17, D-86). */
export const EARLIEST_REPORT_MONTH: MonthKey = '2000-01';
export const EARLIEST_REPORT_WEEK: DateKey = '1999-12-27';

/** Number of months in the Month view chart: the selected month and the 5 before it (FR-REP-03). */
export const MONTH_SERIES_LENGTH = 6;

export type ReportCategory = {
  categoryId: number;
  name: string;
  icon: string;
  color: string;
  archived: boolean;
  amountMinor: number;
  /** Share of the period's expenses in tenths of a percent, rounded half up: 500 = 50.0 %. */
  shareTenths: number;
};

export type Report = {
  period: ReportPeriod;
  /** The current period is the latest one; Reports disables › there (FR-REP-01, TC-REP-07). */
  isCurrent: boolean;
  totals: { incomeMinor: number; expenseMinor: number; netMinor: number };
  /** Month view: the selected month and the 5 before it, oldest first; empty months are 0. */
  monthSeries: { month: MonthKey; incomeMinor: number; expenseMinor: number }[] | null;
  /** Week view: expenses per day, Monday to Sunday; days without expenses are 0. */
  dailySeries: { date: DateKey; expenseMinor: number }[] | null;
  /** Expense categories of the period, largest first (FR-REP-05); empty with no expenses. */
  categories: ReportCategory[];
  /** Any income or expense in the period; otherwise the whole-screen empty state (FR-REP-07). */
  hasTransactions: boolean;
};

/** The current week or month on the device's local calendar (FR-REP-01 default). */
export function currentPeriod(kind: ReportPeriod['kind'], now: Date = new Date()): ReportPeriod {
  return kind === 'week'
    ? { kind: 'week', monday: weekStart(todayKey(now)) }
    : { kind: 'month', month: monthKey(now) };
}

/**
 * The first and last day of `period` for the Transactions date filter (TC-REP-08, D-89), both
 * included and kept within 1 January 2000 … today, the dates the range picker allows (D-17): the
 * current period ends today and the week of 27 December 1999 starts on 1 January 2000.
 */
export function periodDateRange(
  period: ReportPeriod,
  now: Date = new Date(),
): { start: DateKey; end: DateKey } {
  const range = period.kind === 'week' ? weekRange(period.monday) : monthKeyRange(period.month);
  const last = addDays(range.endExclusive, -1);
  const today = todayKey(now);
  return {
    start: range.start < EARLIEST_TRANSACTION_DATE ? EARLIEST_TRANSACTION_DATE : range.start,
    end: last > today ? today : last,
  };
}

/** Whether `period` is a valid week or month from the earliest period up to the current one. */
function isAllowed(period: ReportPeriod, now: Date): boolean {
  if (period.kind === 'week') {
    const current = weekStart(todayKey(now));
    return (
      isValidDateKey(period.monday) &&
      weekStart(period.monday) === period.monday &&
      period.monday >= EARLIEST_REPORT_WEEK &&
      period.monday <= current
    );
  }
  return (
    isValidMonthKey(period.month) &&
    period.month >= EARLIEST_REPORT_MONTH &&
    period.month <= monthKey(now)
  );
}

/**
 * The report for `period` (FR-REP-01–07). A week must start on a Monday; neither a week nor a
 * month may be later than the current one or earlier than the earliest period.
 */
export function loadReport(
  db: DbClient,
  period: ReportPeriod,
  now: Date = new Date(),
): Promise<Report> {
  if (!isAllowed(period, now)) {
    return Promise.reject(new ReportError('INVALID_INPUT', 'This period cannot be shown.'));
  }
  const range = period.kind === 'week' ? weekRange(period.monday) : monthKeyRange(period.month);
  const current = currentPeriod(period.kind, now);
  const isCurrent =
    period.kind === 'week'
      ? current.kind === 'week' && current.monday === period.monday
      : current.kind === 'month' && current.month === period.month;

  return db.withTransaction(async (tx) => {
    const totals = await sumByTypeInRange(tx, range.start, range.endExclusive);

    let monthSeries: Report['monthSeries'] = null;
    let dailySeries: Report['dailySeries'] = null;
    if (period.kind === 'month') {
      const months = Array.from({ length: MONTH_SERIES_LENGTH }, (_, index) =>
        addMonths(period.month, index - (MONTH_SERIES_LENGTH - 1)),
      );
      const first = months[0] ?? period.month;
      const rows = await sumByTypeByMonth(tx, monthKeyRange(first).start, range.endExclusive);
      const byMonth = new Map(rows.map((row) => [row.month, row]));
      // Months without transactions are 0 (TC-REP-03).
      monthSeries = months.map((month) => {
        const row = byMonth.get(month);
        return {
          month,
          incomeMinor: row?.incomeMinor ?? 0,
          expenseMinor: row?.expenseMinor ?? 0,
        };
      });
    } else {
      const rows = await sumExpensesByDay(tx, range.start, range.endExclusive);
      const byDay = new Map(rows.map((row) => [row.date, row.expenseMinor]));
      // Days without expenses are 0, so there are always seven bars (TC-REP-04).
      dailySeries = weekDays(period.monday).map((date) => ({
        date,
        expenseMinor: byDay.get(date) ?? 0,
      }));
    }

    const categoryRows = await listExpenseTotalsByCategory(tx, range.start, range.endExclusive);
    const categories = categoryRows.map((row) => ({
      categoryId: row.categoryId,
      name: row.categoryName,
      icon: row.categoryIcon,
      color: row.categoryColor,
      archived: row.categoryArchived,
      amountMinor: row.totalMinor,
      // Every category total is ≤ the expense total, which is > 0 when a category exists.
      shareTenths: mulDivRound(row.totalMinor, 1000, totals.expenseMinor),
    }));

    return {
      period,
      isCurrent,
      totals: {
        incomeMinor: totals.incomeMinor,
        expenseMinor: totals.expenseMinor,
        // Both totals are checked safe integers ≥ 0, so the difference is exact (§6.5).
        netMinor: totals.incomeMinor - totals.expenseMinor,
      },
      monthSeries,
      dailySeries,
      categories,
      hasTransactions: totals.incomeMinor > 0 || totals.expenseMinor > 0,
    };
  });
}
