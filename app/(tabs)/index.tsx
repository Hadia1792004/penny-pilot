import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  BalanceCard,
  MonthSwitcher,
  SectionHeader,
  StatCard,
  TransactionRow,
} from '@/components/common';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FloatingAddButton,
  Screen,
  Skeleton,
} from '@/components/ui';
import { APP_NAME } from '@/constants/app';
import { BudgetSnapshotCard } from '@/features/budgets/components/BudgetSnapshotCard';
import { toCategoryVisual } from '@/features/categories/categoryVisual';
import { useDashboard } from '@/features/transactions/hooks/useDashboard';
import { useMonthSwipe } from '@/features/transactions/hooks/useMonthSwipe';
import { EARLIEST_DASHBOARD_MONTH } from '@/features/transactions/services/transactionService';
import {
  addMonths,
  formatDateLabel,
  formatMonthKey,
  monthKey,
  todayKey,
  type MonthKey,
} from '@/lib/dates';
import type { SwipeDirection } from '@/lib/swipe';
import { size, spacing } from '@/theme';

const SKELETON_ROWS = 3;

/** Shown while Home loads or after a load failure: placeholders, never wrong numbers (§5.3). */
function DashboardPlaceholders() {
  return (
    <View accessible accessibilityLabel="Loading" style={styles.placeholders}>
      <Skeleton height={size.listRowMinHeight * 2} />
      <View style={styles.stats}>
        <View style={styles.grow}>
          <Skeleton height={size.listRowMinHeight} />
        </View>
        <View style={styles.grow}>
          <Skeleton height={size.listRowMinHeight} />
        </View>
      </View>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <Skeleton key={index} height={size.listRowMinHeight} />
      ))}
    </View>
  );
}

/**
 * Home (Dashboard) — UI_UX_AND_BRANDING.md §5.3, FR-DSH-01–09, on the real database. A month
 * switcher (buttons, or a swipe across the screen) moves from January 2000 to the current month;
 * the figures, budget snapshot and transactions follow the selected month (D-100).
 */
export default function HomeScreen() {
  const today = todayKey();
  const currentMonth = monthKey(new Date());
  // `null` = the current month, which follows the calendar when the date changes.
  const [selected, setSelected] = useState<MonthKey | null>(null);
  const pastMonth = selected !== null && selected < currentMonth ? selected : null;
  const shown = pastMonth ?? currentMonth;
  const dashboard = useDashboard(pastMonth);

  const canGoBack = shown > EARLIEST_DASHBOARD_MONTH;
  const canGoForward = shown < currentMonth;
  const goTo = useCallback(
    (month: MonthKey) => setSelected(month >= currentMonth ? null : month),
    [currentMonth],
  );
  const showPrevious = useCallback(() => {
    if (canGoBack) goTo(addMonths(shown, -1));
  }, [canGoBack, goTo, shown]);
  const showNext = useCallback(() => {
    if (canGoForward) goTo(addMonths(shown, 1));
  }, [canGoForward, goTo, shown]);
  const onSwipe = useCallback(
    (direction: SwipeDirection) => (direction === 'previous' ? showPrevious() : showNext()),
    [showPrevious, showNext],
  );
  const swipeHandlers = useMonthSwipe(onSwipe);

  const monthLabel = formatMonthKey(shown);
  const isPast = pastMonth !== null;
  const openBudgets = () => router.navigate('/budgets');

  return (
    <Screen
      title={APP_NAME}
      dashboard
      overlay={<FloatingAddButton />}
      onRefresh={dashboard.refresh}
      refreshing={dashboard.status === 'ready' && dashboard.refreshing === true}
    >
      <View style={styles.content} testID="home-month-swipe" {...swipeHandlers}>
        <MonthSwitcher
          label={monthLabel}
          caption="This month"
          onPrevious={showPrevious}
          onNext={showNext}
          previousDisabled={!canGoBack}
          nextDisabled={!canGoForward}
          onCurrent={isPast ? () => setSelected(null) : undefined}
        />

        {dashboard.status === 'error' ? (
          <ErrorBanner message="Couldn't load your figures." onRetry={dashboard.retry} />
        ) : null}
        {dashboard.status !== 'ready' ? <DashboardPlaceholders /> : null}
        {dashboard.status === 'ready' ? (
          <>
            <BalanceCard
              balanceMinor={dashboard.data.balanceMinor}
              label={isPast ? `Balance at end of ${monthLabel}` : undefined}
            />

            <SectionHeader title="Income and expenses" />
            <View style={styles.stats}>
              <StatCard
                label="Income"
                amountMinor={dashboard.data.monthIncomeMinor}
                type="income"
              />
              <StatCard
                label="Expenses"
                amountMinor={dashboard.data.monthExpenseMinor}
                type="expense"
              />
            </View>

            <BudgetSnapshotCard
              budget={dashboard.data.budget}
              onOpenBudgets={openBudgets}
              pastMonthLabel={isPast ? monthLabel : undefined}
            />

            <View style={styles.recentHeader}>
              <View style={styles.grow}>
                <SectionHeader title={isPast ? `Latest in ${monthLabel}` : 'Recent transactions'} />
              </View>
              {dashboard.data.recent.length > 0 ? (
                <Button
                  label="See all"
                  variant="ghost"
                  onPress={() => router.navigate('/transactions')}
                />
              ) : null}
            </View>
            <Card>
              {dashboard.data.recent.length === 0 ? (
                isPast ? (
                  <EmptyState
                    icon="calendar-outline"
                    title={`No transactions in ${monthLabel}`}
                    message="Nothing was recorded in this month."
                  />
                ) : (
                  <EmptyState
                    icon="receipt-outline"
                    title="No transactions yet"
                    message="Tap + to add your first income or expense."
                    footnote="Tip: add the money you already have as income under Other Income."
                  />
                )
              ) : (
                dashboard.data.recent.map((transaction) => {
                  const visual = toCategoryVisual({
                    icon: transaction.categoryIcon,
                    color: transaction.categoryColor,
                  });
                  return (
                    <TransactionRow
                      key={transaction.id}
                      type={transaction.type}
                      amountMinor={transaction.amountMinor}
                      categoryName={transaction.categoryName}
                      categoryIcon={visual.icon}
                      categoryColor={visual.color}
                      subtitle={transaction.note ?? formatDateLabel(transaction.date, today)}
                      onPress={() => router.push(`/transaction/${transaction.id}`)}
                    />
                  );
                })
              )}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  placeholders: { gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.md },
  recentHeader: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
