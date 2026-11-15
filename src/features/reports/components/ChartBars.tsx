import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { BarChart, type barDataItem } from 'react-native-gifted-charts';

import { AppText } from '@/components/ui';
import { spacing, tabularNums, typography, useTheme } from '@/theme';

/** A bar of a Reports chart. */
export type ChartBar = {
  value: number;
  color: 'income' | 'expense';
  /** Shown under the first bar of each group. */
  label?: string;
};

type ChartBarsProps = {
  bars: ChartBar[];
  /** Bars drawn side by side for each month or day: 2 for income vs. expenses, 1 for daily. */
  barsPerGroup: 1 | 2;
  /** What TalkBack reads for the whole chart (§5.7, TC-REP-09). */
  summary: string;
  /** Exact amounts shown under the chart for the tapped bar (§5.7, D-87). */
  describeBar: (index: number) => string;
};

/** Drawing area of a bar chart (the Phase 2 placeholder height). */
export const CHART_HEIGHT = spacing.xxxl * 3;
const SECTIONS = 4;
const BAR_GAP_IN_GROUP = spacing.xxs;
const BAR_CORNER = spacing.xs;

/**
 * Bar chart frame shared by the Reports charts (§5.7, D-87): themed with tokens, sized to the
 * card width so every bar fits without scrolling, no y-axis numbers (exact amounts come from
 * the tap readout and the summary), and one accessible element for TalkBack.
 */
export function ChartBars({ bars, barsPerGroup, summary, describeBar }: ChartBarsProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  const groups = Math.ceil(bars.length / barsPerGroup);
  // Width = groups × (bars + 1) bar widths + the gaps inside groups: one bar width between
  // groups, and half a bar width at each end.
  const gapsInGroups = groups * (barsPerGroup - 1) * BAR_GAP_IN_GROUP;
  const barWidth = Math.max(0, (width - gapsInGroups) / (groups * (barsPerGroup + 1)));
  const labelWidth = barsPerGroup * barWidth + (barsPerGroup - 1) * BAR_GAP_IN_GROUP;
  const labelTextStyle = [typography.caption, { color: colors.textSecondary }];

  const data: barDataItem[] = bars.map((bar, index) => {
    const endsGroup = (index + 1) % barsPerGroup === 0;
    return {
      value: bar.value,
      frontColor: colors[bar.color],
      label: bar.label,
      labelWidth,
      labelTextStyle,
      spacing: endsGroup ? barWidth : BAR_GAP_IN_GROUP,
    };
  });
  const allZero = bars.every((bar) => bar.value === 0);

  return (
    <View style={styles.container}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        style={styles.chart}
      >
        {width > 0 ? (
          <BarChart
            data={data}
            width={width}
            height={CHART_HEIGHT}
            barWidth={barWidth}
            initialSpacing={barWidth / 2}
            endSpacing={0}
            barBorderTopLeftRadius={BAR_CORNER}
            barBorderTopRightRadius={BAR_CORNER}
            noOfSections={SECTIONS}
            // A period without any amount still draws its empty bars on a flat scale.
            maxValue={allZero ? SECTIONS : undefined}
            hideYAxisText
            yAxisLabelWidth={0}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            rulesColor={colors.border}
            disableScroll
            onPress={(_item: barDataItem, index: number) => setSelected(index)}
          />
        ) : null}
      </View>
      {/* The summary already gives TalkBack every amount, so the readout is for sight only. */}
      <AppText
        color={selected === null ? 'textSecondary' : 'textPrimary'}
        style={tabularNums}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {selected === null ? 'Tap a bar to see its amounts.' : describeBar(selected)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  chart: { minHeight: CHART_HEIGHT },
});
