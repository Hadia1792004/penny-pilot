import { dailyChartSummary, dayBarText } from '@/features/reports/chartSummaries';
import type { Report } from '@/features/reports/services/reportService';
import { formatWeekday } from '@/lib/dates';

import { ChartBars, type ChartBar } from './ChartBars';

type DailyBarChartProps = {
  /** The Monday of the selected week. */
  monday: string;
  /** Expenses per day, Monday to Sunday (`loadReport`, FR-REP-04). */
  series: NonNullable<Report['dailySeries']>;
};

/** Week view chart (§5.7, FR-REP-04): one expense bar per day, Monday to Sunday. */
export function DailyBarChart({ monday, series }: DailyBarChartProps) {
  const bars: ChartBar[] = series.map((item) => ({
    value: item.expenseMinor,
    color: 'expense',
    label: formatWeekday(item.date, 'short'),
  }));
  return (
    <ChartBars
      bars={bars}
      barsPerGroup={1}
      summary={dailyChartSummary(monday, series)}
      describeBar={(index) => {
        const item = series[index];
        return item ? dayBarText(item) : '';
      }}
    />
  );
}
