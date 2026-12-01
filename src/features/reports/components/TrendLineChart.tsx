import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { LineChart, type lineDataItem } from 'react-native-gifted-charts';

import { trendChartSummary } from '@/features/reports/chartSummaries';
import type { Report } from '@/features/reports/services/reportService';
import { formatMonthName } from '@/lib/dates';
import { spacing, typography, useTheme } from '@/theme';

import { CHART_HEIGHT } from './ChartBars';

type TrendLineChartProps = {
  /** The selected month and the 5 before it, oldest first (`loadReport`, D-86). */
  series: NonNullable<Report['monthSeries']>;
};

const SECTIONS = 4;
const LINE_THICKNESS = spacing.xxs;
const POINT_RADIUS = spacing.xs;

/**
 * Spending trend (FR-REP-08, D-95): a line of monthly expense totals for the six months ending
 * with the selected month. Drawn like the bar charts (D-87) — token colours, sized to the card,
 * no y-axis numbers, no animation — but **not interactive**: it has no tap readout and no touch
 * targets, and TalkBack reads it as one element whose summary gives every amount.
 */
export function TrendLineChart({ series }: TrendLineChartProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  // One slot per month; each point sits in the middle of its slot, under its label.
  const slot = series.length > 0 ? width / series.length : 0;
  const labelTextStyle = [typography.caption, { color: colors.textSecondary }];
  // Points hold plain values only: the library copies `data` by writing into every nested object,
  // which throws on the shared caption style once React Native has frozen it (development builds).
  const data: lineDataItem[] = series.map((item) => ({
    value: item.expenseMinor,
    label: formatMonthName(item.month, 'short'),
  }));
  const allZero = series.every((item) => item.expenseMinor === 0);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={trendChartSummary(series)}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={styles.chart}
    >
      {width > 0 ? (
        // pointerEvents "none": nothing in the chart reacts to touch (D-95).
        <View pointerEvents="none">
          <LineChart
            data={data}
            width={width}
            height={CHART_HEIGHT}
            initialSpacing={slot / 2}
            spacing={slot}
            endSpacing={0}
            color={colors.expense}
            thickness={LINE_THICKNESS}
            dataPointsColor={colors.expense}
            dataPointsRadius={POINT_RADIUS}
            noOfSections={SECTIONS}
            // Six months without expenses still draw a flat line on a fixed scale.
            maxValue={allZero ? SECTIONS : undefined}
            hideYAxisText
            yAxisLabelWidth={0}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            xAxisLabelTextStyle={labelTextStyle}
            rulesColor={colors.border}
            disableScroll
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { minHeight: CHART_HEIGHT },
});
