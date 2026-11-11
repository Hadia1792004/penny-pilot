import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategoryIcon, SampleDataNote, SectionHeader } from '@/components/common';
import { AppText, Card, EmptyState, IconButton, Screen, SegmentedControl } from '@/components/ui';
import {
  SAMPLE_TRANSACTIONS,
  SAMPLE_WEEK_LABEL,
  sampleCategory,
  sampleCategoryShares,
  sampleTotals,
  type CategoryShare,
} from '@/constants/sampleData';
import { formatMonthYear } from '@/lib/dates';
import { formatMinor, formatMinorForSpeech, formatSignedMinor } from '@/lib/money';
import { useToast } from '@/providers/ToastProvider';
import { radius, size, spacing, tabularNums, useTheme, type ColorName } from '@/theme';

type Period = 'week' | 'month';

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

// Placeholder area where the Phase 6 charts will be drawn.
const CHART_HEIGHT = spacing.xxxl * 3;
const SHARE_BAR_HEIGHT = spacing.xs;

/** Reports — UI_UX_AND_BRANDING.md §5.7, with Phase 2 sample data and chart placeholders. */
export default function ReportsScreen() {
  const { showToast } = useToast();
  const [period, setPeriod] = useState<Period>('month');
  const transactions = SAMPLE_TRANSACTIONS.filter(
    (transaction) => period === 'month' || transaction.inCurrentWeek,
  );
  const totals = sampleTotals(transactions);
  const shares = sampleCategoryShares(transactions);
  const periodLabel = period === 'month' ? formatMonthYear(new Date()) : SAMPLE_WEEK_LABEL;

  return (
    <Screen title="Reports">
      <SegmentedControl
        options={PERIOD_OPTIONS}
        value={period}
        onChange={setPeriod}
        accessibilityLabel="Report period"
      />
      <View style={styles.periodSwitcher}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel={period === 'month' ? 'Previous month' : 'Previous week'}
          onPress={() => showToast('Earlier periods arrive in Phase 6.')}
        />
        <AppText variant="title" accessibilityRole="header">
          {periodLabel}
        </AppText>
        {/* The current period is the latest one (TC-REP-07). */}
        <IconButton
          icon="chevron-forward"
          accessibilityLabel={period === 'month' ? 'Next month' : 'Next week'}
          onPress={() => {}}
          disabled
        />
      </View>

      {totals.count === 0 ? (
        <EmptyState
          icon="bar-chart-outline"
          title="No transactions in this period"
          message="Weekly and monthly charts of your income and spending will appear here."
        />
      ) : (
        <>
          <Card style={styles.summary}>
            <SummaryItem label="Income" minor={totals.incomeMinor} color="income" />
            <SummaryItem label="Expenses" minor={totals.expenseMinor} color="expense" />
            <SummaryItem label="Net" minor={totals.netMinor} color="textPrimary" signed />
          </Card>

          <ChartPlaceholder
            title={period === 'month' ? 'Income vs. expenses' : 'Daily expenses'}
            summary={`${periodLabel}: income ${formatMinor(totals.incomeMinor)}, expenses ${formatMinor(
              totals.expenseMinor,
            )}`}
          />

          <Card style={styles.card}>
            <AppText variant="title">Spending by category</AppText>
            {shares.length === 0 ? (
              <AppText color="textSecondary">No expenses in this period</AppText>
            ) : (
              <>
                <ChartPlaceholder
                  embedded
                  title="Spending by category"
                  summary={`Total expenses ${formatMinor(totals.expenseMinor)}`}
                />
                <SectionHeader title="Categories" />
                {shares.map((share) => (
                  <CategoryShareRow key={share.categoryName} share={share} />
                ))}
              </>
            )}
          </Card>
          <SampleDataNote>
            Sample data. Charts and earlier periods arrive in Phase 6.
          </SampleDataNote>
        </>
      )}
    </Screen>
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

/**
 * Where the Phase 6 chart will be drawn. Its text summary is what TalkBack reads for the chart
 * (§5.7 accessibility), and it is also shown on screen.
 */
function ChartPlaceholder({
  title,
  summary,
  embedded = false,
}: {
  title: string;
  summary: string;
  embedded?: boolean;
}) {
  const { colors } = useTheme();
  const content = (
    <>
      {embedded ? null : <AppText variant="title">{title}</AppText>}
      <View
        accessible
        accessibilityLabel={`${title} chart. ${summary}`}
        style={[styles.chart, { backgroundColor: colors.surfaceAlt }]}
      >
        <AppText color="textSecondary" style={styles.centered}>
          {summary}
        </AppText>
        <AppText variant="caption" color="textMuted">
          The chart arrives in Phase 6.
        </AppText>
      </View>
    </>
  );
  return embedded ? content : <Card style={styles.card}>{content}</Card>;
}

/** Ranked list row (§5.7): tile, name, amount, % of expenses and a thin bar. */
function CategoryShareRow({ share }: { share: CategoryShare }) {
  const { colors, categoryColors } = useTheme();
  const category = sampleCategory(share.categoryName);
  return (
    <View
      style={styles.shareRow}
      accessible
      accessibilityLabel={`${share.categoryName}, ${formatMinorForSpeech(share.amountMinor)}, ${share.percent} percent of expenses`}
    >
      <CategoryIcon icon={category.icon} color={category.color} />
      <View style={styles.shareText}>
        <View style={styles.shareLine}>
          <AppText style={styles.grow} numberOfLines={1}>
            {share.categoryName}
          </AppText>
          <AppText variant="bodyStrong" style={tabularNums}>
            {formatMinor(share.amountMinor)}
          </AppText>
        </View>
        <View style={styles.shareLine}>
          <View style={[styles.shareTrack, { backgroundColor: colors.surfaceAlt }]}>
            <View
              style={[
                styles.shareFill,
                { width: `${share.percent}%`, backgroundColor: categoryColors[category.color] },
              ]}
            />
          </View>
          <AppText variant="caption" color="textSecondary" style={tabularNums}>
            {`${share.percent}%`}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  periodSwitcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summary: { flexDirection: 'row', gap: spacing.md },
  summaryItem: { flex: 1, gap: spacing.xxs },
  card: { gap: spacing.md },
  chart: {
    minHeight: CHART_HEIGHT,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.lg,
  },
  centered: { textAlign: 'center' },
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
});
