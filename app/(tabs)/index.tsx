import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { BalanceCard, SectionHeader, StatCard, TransactionRow } from '@/components/common';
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
import { formatDateLabel, formatMonthYear, todayKey } from '@/lib/dates';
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
 * Home (Dashboard) — UI_UX_AND_BRANDING.md §5.3, FR-DSH-01–07, on the real database. The budget
 * snapshot shows this month's overall budget, or its "Set a monthly budget" prompt (D-84).
 */
export default function HomeScreen() {
  const dashboard = useDashboard();
  const today = todayKey();
  const openBudgets = () => router.navigate('/budgets');

  return (
    <Screen
      title={APP_NAME}
      subtitle={formatMonthYear(new Date())}
      dashboard
      overlay={<FloatingAddButton />}
      onRefresh={dashboard.refresh}
      refreshing={dashboard.status === 'ready' && dashboard.refreshing === true}
    >
      {dashboard.status === 'error' ? (
        <ErrorBanner message="Couldn't load your figures." onRetry={dashboard.retry} />
      ) : null}
      {dashboard.status !== 'ready' ? <DashboardPlaceholders /> : null}
      {dashboard.status === 'ready' ? (
        <>
          <BalanceCard balanceMinor={dashboard.data.balanceMinor} />

          <SectionHeader title="This month" />
          <View style={styles.stats}>
            <StatCard label="Income" amountMinor={dashboard.data.monthIncomeMinor} type="income" />
            <StatCard
              label="Expenses"
              amountMinor={dashboard.data.monthExpenseMinor}
              type="expense"
            />
          </View>

          <BudgetSnapshotCard budget={dashboard.data.budget} onOpenBudgets={openBudgets} />

          <View style={styles.recentHeader}>
            <View style={styles.grow}>
              <SectionHeader title="Recent transactions" />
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
              <EmptyState
                icon="receipt-outline"
                title="No transactions yet"
                message="Tap + to add your first income or expense."
                footnote="Tip: add the money you already have as income under Other Income."
              />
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  placeholders: { gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.md },
  recentHeader: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
