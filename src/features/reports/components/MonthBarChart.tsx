import { monthBarText, monthChartSummary } from '@/features/reports/chartSummaries';
import type { Report } from '@/features/reports/services/reportService';
import { formatMonthName } from '@/lib/dates';

import { ChartBars, type ChartBar } from './ChartBars';

type MonthBarChartProps = {
  /** The selected month and the 5 before it, oldest first (`loadReport`, FR-REP-03). */
  series: NonNullable<Report['monthSeries']>;
};

/** Month view chart (§5.7, FR-REP-03): income vs. expense bars side by side for each month. */
export function MonthBarChart({ series }: MonthBarChartProps) {
  const bars: ChartBar[] = series.flatMap((item) => [
    { value: item.incomeMinor, color: 'income', label: formatMonthName(item.month, 'short') },
    { value: item.expenseMinor, color: 'expense' },
  ]);
  return (
    <ChartBars
      bars={bars}
      barsPerGroup={2}
      summary={monthChartSummary(series)}
      describeBar={(index) => {
        // Bars come in income–expense pairs, one pair per month.
        const item = series[Math.floor(index / 2)];
        return item ? monthBarText(item) : '';
      }}
    />
  );
}
