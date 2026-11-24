import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryIcon, SectionHeader } from '@/components/common';
import {
  AppText,
  Card,
  EmptyState,
  ErrorBanner,
  IconButton,
  Screen,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { toCategoryVisual } from '@/features/categories/categoryVisual';
import { formatShareTenths } from '@/features/reports/chartSummaries';
import {
  CategoryDonut,
  DailyBarChart,
  MonthBarChart,
  TrendLineChart,
} from '@/features/reports/components';
import { useReport } from '@/features/reports/hooks/useReport';
import {
  currentPeriod,
  EARLIEST_REPORT_MONTH,
  EARLIEST_REPORT_WEEK,
  periodDateRange,
  type Report,
  type ReportCategory,
  type ReportPeriod,
} from '@/features/reports/services/reportService';
import { addMonths, addWeeks, formatMonthKey, formatWeekRange } from '@/lib/dates';
import { formatMinor, formatMinorForSpeech, formatSignedMinor } from '@/lib/money';
import { opacity, radius, size, spacing, tabularNums, useTheme, type ColorName } from '@/theme';

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

const SHARE_BAR_HEIGHT = spacing.xs;
const SKELETON_CARDS = 2;

/** "November 2026" or "9–15 Nov 2026" (§5.7, D-86). */
function periodLabel(period: ReportPeriod): string {
  return period.kind === 'week' ? formatWeekRange(period.monday) : formatMonthKey(period.month);
}

/** The period before or after `period` (`step` −1 or 1). */
function movePeriod(period: ReportPeriod, step: -1 | 1): ReportPeriod {
  return period.kind === 'week'
    ? { kind: 'week', monday: addWeeks(period.monday, step) }
    : { kind: 'month', month: addMonths(period.month, step) };
}

function isSamePeriod(a: ReportPeriod, b: ReportPeriod): boolean {
  if (a.kind === 'week') return b.kind === 'week' && a.monday === b.monday;
  return b.kind === 'month' && a.month === b.month;
}

function isEarliest(period: ReportPeriod): boolean {
  return period.kind === 'week'
    ? period.monday <= EARLIEST_REPORT_WEEK
    : period.month <= EARLIEST_REPORT_MONTH;
}

/**
 * Reports — UI_UX_AND_BRANDING.md §5.7, FR-REP-01–07, on the real database (D-86 – D-88). Opens on
 * the current month; switching Week/Month starts again at the current week or month.
 */
export default function ReportsScreen() {
  const [period, setPeriod] = useState<ReportPeriod>(() => currentPeriod('month'));
  const report = useReport(period);
  const isCurrent = isSamePeriod(period, currentPeriod(period.kind));
  const unit = period.kind === 'week' ? 'week' : 'month';

  return (
    <Screen
      title="Reports"
      onRefresh={report.refresh}
      refreshing={report.status === 'ready' && report.refreshing === true}
    >
      <SegmentedControl
        options={PERIOD_OPTIONS}
        value={period.kind}
        onChange={(kind) => setPeriod(currentPeriod(kind))}
        accessibilityLabel="Report period"
      />
      <View style={styles.periodSwitcher}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel={`Previous ${unit}`}
          onPress={() => setPeriod(movePeriod(period, -1))}
          disabled={isEarliest(period)}
        />
        <AppText variant="title" accessibilityRole="header">
          {periodLabel(period)}
        </AppText>
        {/* The current period is the latest one (TC-REP-07). */}
        <IconButton
          icon="chevron-forward"
          accessibilityLabel={`Next ${unit}`}
          onPress={() => setPeriod(movePeriod(period, 1))}
          disabled={isCurrent}
        />
      </View>

      {report.status === 'error' ? (
        <ErrorBanner message="Couldn't load your reports." onRetry={report.retry} />
      ) : null}
      {report.status !== 'ready' ? <ReportPlaceholders /> : null}
      {report.status === 'ready' ? <ReportContent data={report.data} /> : null}
    </Screen>
  );
}

/** Summary, charts and the ranked categories of a loaded report; one empty state without data. */
function ReportContent({ data }: { data: Report }) {
  const { totals, period, categories } = data;
  if (!data.hasTransactions) {
    return (
      <EmptyState
        icon="bar-chart-outline"
        title="No transactions in this period"
        message="Weekly and monthly charts of your income and spending will appear here."
      />
    );
  }

  return (
    <>
      <Card style={styles.summary}>
        <SummaryItem label="Income" minor={totals.incomeMinor} color="income" />
        <SummaryItem label="Expenses" minor={totals.expenseMinor} color="expense" />
        <SummaryItem label="Net" minor={totals.netMinor} color="textPrimary" signed />
      </Card>

      <Card style={styles.card}>
        <AppText variant="title">
          {period.kind === 'month' ? 'Income vs. expenses' : 'Daily expenses'}
        </AppText>
        {period.kind === 'month' && data.monthSeries ? (
          <MonthBarChart series={data.monthSeries} />
        ) : null}
        {period.kind === 'week' && data.dailySeries ? (
          <DailyBarChart monday={period.monday} series={data.dailySeries} />
        ) : null}
      </Card>

      {/* Month view only: the six months ending with the selected one (D-95). */}
      {period.kind === 'month' && data.monthSeries ? (
        <Card style={styles.card}>
          <AppText variant="title">Spending trend</AppText>
          <TrendLineChart series={data.monthSeries} />
        </Card>
      ) : null}

      <Card style={styles.card}>
        <AppText variant="title">Spending by category</AppText>
        {categories.length === 0 ? (
          <AppText color="textSecondary">No expenses in this period</AppText>
        ) : (
          <>
            <CategoryDonut expenseMinor={totals.expenseMinor} categories={categories} />
            <SectionHeader title="Categories" />
            {categories.map((category) => (
              <CategoryShareRow
                key={category.categoryId}
                category={category}
                onPress={() => openTransactions(category.categoryId, period)}
              />
            ))}
          </>
        )}
      </Card>
    </>
  );
}

function SummaryItem({
  label,
  minor,
  color,
  signed = false,
}: {
  label: string;
  minor: number;
  color: ColorName;
  signed?: boolean;
}) {
  return (
    <View
      style={styles.summaryItem}
      accessible
      accessibilityLabel={`${label}, ${formatMinorForSpeech(minor)}`}
    >
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <AppText
        variant="bodyStrong"
        color={color}
        style={tabularNums}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {signed ? formatSignedMinor(minor) : formatMinor(minor)}
      </AppText>
    </View>
  );
}

/** Transactions filtered by the category and the period's days (§5.7, TC-REP-08, D-89). */
function openTransactions(categoryId: number, period: ReportPeriod) {
  const { start, end } = periodDateRange(period);
  router.navigate({
    pathname: '/transactions',
    params: { categoryId: String(categoryId), start, end },
  });
}

/**
 * Ranked list row (§5.7): tile, name, amount, % of expenses (D-87) and a thin bar; a tap opens
 * the category's transactions in the period (D-89).
 */
function CategoryShareRow({
  category,
  onPress,
}: {
  category: ReportCategory;
  onPress: () => void;
}) {
  const { colors, categoryColors } = useTheme();
  const visual = toCategoryVisual(category);
  const share = formatShareTenths(category.shareTenths);
  return (
    <Pressable
      style={({ pressed }) => [styles.shareRow, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${category.name}, ${formatMinorForSpeech(category.amountMinor)}, ${share} percent of expenses`}
      accessibilityHint="Shows these transactions"
      onPress={onPress}
    >
      <CategoryIcon icon={visual.icon} color={visual.color} />
      <View style={styles.shareText}>
        <View style={styles.shareLine}>
          {/* Wraps rather than being cut off at large font sizes (D-124). */}
          <AppText style={styles.grow}>{category.name}</AppText>
          <AppText variant="bodyStrong" style={tabularNums}>
            {formatMinor(category.amountMinor)}
          </AppText>
        </View>
        <View style={styles.shareLine}>
          <View style={[styles.shareTrack, { backgroundColor: colors.surfaceAlt }]}>
            {/* The formatted share is the bar width, so the screen does no arithmetic. */}
            <View
              style={[
                styles.shareFill,
                { width: `${share}%`, backgroundColor: categoryColors[visual.color] },
              ]}
            />
          </View>
          <AppText variant="caption" color="textSecondary" style={tabularNums}>
            {`${share} %`}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

function ReportPlaceholders() {
  return (
    <View accessible accessibilityLabel="Loading" style={styles.placeholders}>
      <Skeleton height={size.listRowMinHeight} />
      {Array.from({ length: SKELETON_CARDS }, (_, index) => (
        <Skeleton key={index} height={size.listRowMinHeight * 3} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  periodSwitcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summary: { flexDirection: 'row', gap: spacing.md },
  summaryItem: { flex: 1, gap: spacing.xxs },
  card: { gap: spacing.md },
  shareRow: {
    minHeight: size.listRowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  shareText: { flex: 1, gap: spacing.xs },
  shareLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  shareTrack: { flex: 1, height: SHARE_BAR_HEIGHT, borderRadius: radius.full, overflow: 'hidden' },
  shareFill: { height: '100%', borderRadius: radius.full },
  placeholders: { gap: spacing.md },
  pressed: { opacity: opacity.pressed },
});
