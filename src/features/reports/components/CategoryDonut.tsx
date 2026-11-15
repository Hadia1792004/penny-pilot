import { StyleSheet, View } from 'react-native';
import { PieChart, type pieDataItem } from 'react-native-gifted-charts';

import { AppText } from '@/components/ui';
import { toCategoryVisual } from '@/features/categories/categoryVisual';
import { donutSummary } from '@/features/reports/chartSummaries';
import type { ReportCategory } from '@/features/reports/services/reportService';
import { formatMinor } from '@/lib/money';
import { spacing, tabularNums, useTheme } from '@/theme';

type CategoryDonutProps = {
  /** The period's total expenses, shown in the centre (`loadReport` totals). */
  expenseMinor: number;
  /** The ranked categories of the period (`loadReport`, FR-REP-05). */
  categories: ReportCategory[];
};

const DONUT_RADIUS = spacing.xxxl * 2;
const DONUT_INNER_RADIUS = spacing.xxxl + spacing.lg;
const SEGMENT_GAP = spacing.xxs;

/**
 * Category donut (§5.7, FR-REP-05): one segment per category in its colour, the total expenses in
 * the centre, and the summary as what TalkBack reads (TC-REP-09). Draws nothing without
 * categories; the Reports card shows "No expenses in this period" instead.
 */
export function CategoryDonut({ expenseMinor, categories }: CategoryDonutProps) {
  const { colors, categoryColors } = useTheme();
  if (categories.length === 0) return null;

  const data: pieDataItem[] = categories.map((category) => ({
    value: category.amountMinor,
    color: categoryColors[toCategoryVisual(category).color],
  }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={donutSummary(expenseMinor, categories)}
      style={styles.container}
    >
      <PieChart
        data={data}
        donut
        radius={DONUT_RADIUS}
        innerRadius={DONUT_INNER_RADIUS}
        innerCircleColor={colors.surface}
        // A thin line in the card colour keeps neighbouring segments apart.
        strokeWidth={categories.length > 1 ? SEGMENT_GAP : 0}
        strokeColor={colors.surface}
        centerLabelComponent={() => (
          <View style={styles.centre}>
            <AppText variant="caption" color="textSecondary">
              Total
            </AppText>
            <AppText
              variant="bodyStrong"
              style={tabularNums}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatMinor(expenseMinor)}
            </AppText>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  centre: {
    alignItems: 'center',
    maxWidth: DONUT_INNER_RADIUS * 2 - spacing.lg,
  },
});
