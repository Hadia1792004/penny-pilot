import { formatMonthKey, formatMonthName, formatWeekday, formatWeekRange } from '@/lib/dates';
import { formatMinor } from '@/lib/money';
import type { Report, ReportCategory } from '@/features/reports/services/reportService';

/**
 * Text summaries of the Reports charts (UI_UX_AND_BRANDING.md §5.7 accessibility, NFR-10,
 * TC-REP-09, D-87). TalkBack reads them instead of the chart drawing. Pure functions.
 */

type MonthSeries = NonNullable<Report['monthSeries']>;
type DailySeries = NonNullable<Report['dailySeries']>;

/**
 * A category share stored in tenths of a percent (D-86) as display text, with one decimal that
 * is dropped when it is 0 (D-87): 500 → "50", 333 → "33.3", 5 → "0.5".
 */
export function formatShareTenths(tenths: number): string {
  if (!Number.isSafeInteger(tenths) || tenths < 0) {
    throw new RangeError(`Share must be a whole number of tenths ≥ 0, got ${tenths}.`);
  }
  const tenth = tenths % 10;
  // Exact: tenths − tenth is a multiple of 10.
  const whole = (tenths - tenth) / 10;
  return tenth === 0 ? String(whole) : `${whole}.${tenth}`;
}

/** "June to November 2026", or "December 2025 to May 2026" across a year end. */
function monthSpan(series: MonthSeries): string {
  const first = series[0];
  const last = series[series.length - 1];
  if (!first || !last) return '';
  const lastLabel = formatMonthKey(last.month);
  if (first.month.slice(0, 4) !== last.month.slice(0, 4)) {
    return `${formatMonthKey(first.month)} to ${lastLabel}`;
  }
  return `${formatMonthName(first.month)} to ${lastLabel}`;
}

/** One month of the grouped bar chart: "November: income Rs 50,000, expenses Rs 32,450". */
export function monthBarText(item: MonthSeries[number]): string {
  return `${formatMonthName(item.month)}: income ${formatMinor(item.incomeMinor)}, expenses ${formatMinor(
    item.expenseMinor,
  )}`;
}

/** One day of the daily bar chart: "Monday Rs 1,500". */
export function dayBarText(item: DailySeries[number]): string {
  return `${formatWeekday(item.date)} ${formatMinor(item.expenseMinor)}`;
}

/**
 * "Income vs. expenses, June to November 2026. June: income Rs 0, expenses Rs 0; … November:
 * income Rs 50,000, expenses Rs 32,450."
 */
export function monthChartSummary(series: MonthSeries): string {
  return `Income vs. expenses, ${monthSpan(series)}. ${series.map(monthBarText).join('; ')}.`;
}

/** One month of the spending trend: "November Rs 32,450" (D-95). */
export function monthExpenseText(item: MonthSeries[number]): string {
  return `${formatMonthName(item.month)} ${formatMinor(item.expenseMinor)}`;
}

/**
 * "Spending trend, June to November 2026. June Rs 0; July Rs 12,400; … November Rs 32,450."
 * The trend line has no tap readout, so this summary carries every amount (D-95).
 */
export function trendChartSummary(series: MonthSeries): string {
  return `Spending trend, ${monthSpan(series)}. ${series.map(monthExpenseText).join('; ')}.`;
}

/** "Daily expenses, 9–15 Nov 2026. Monday Rs 1,500; Tuesday Rs 0; … Sunday Rs 0." */
export function dailyChartSummary(monday: string, series: DailySeries): string {
  return `Daily expenses, ${formatWeekRange(monday)}. ${series.map(dayBarText).join('; ')}.`;
}

/**
 * "Spending by category, total Rs 10,000. Food Rs 5,000, 50 percent; Transportation Rs 3,000,
 * 30 percent."
 */
export function donutSummary(expenseMinor: number, categories: ReportCategory[]): string {
  const parts = categories.map(
    (category) =>
      `${category.name} ${formatMinor(category.amountMinor)}, ${formatShareTenths(
        category.shareTenths,
      )} percent`,
  );
  return `Spending by category, total ${formatMinor(expenseMinor)}. ${parts.join('; ')}.`;
}
