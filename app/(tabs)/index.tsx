import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import {
  BalanceCard,
  SampleDataNote,
  SectionHeader,
  StatCard,
  TransactionRow,
} from '@/components/common';
import { Button, Card, EmptyState, FloatingAddButton, Screen } from '@/components/ui';
import { APP_NAME } from '@/constants/app';
import {
  SAMPLE_OVERALL_BUDGET,
  SAMPLE_TRANSACTIONS,
  sampleCategory,
  samplePercentUsed,
  sampleTotals,
} from '@/constants/sampleData';
import { BudgetSnapshotCard } from '@/features/budgets/components/BudgetSnapshotCard';
import { formatMonthYear } from '@/lib/dates';
import { spacing } from '@/theme';

const RECENT_COUNT = 5;

/** Home (Dashboard) — UI_UX_AND_BRANDING.md §5.3, with Phase 2 sample data (D-40). */
export default function HomeScreen() {
  const totals = sampleTotals(SAMPLE_TRANSACTIONS);
  const recent = SAMPLE_TRANSACTIONS.slice(0, RECENT_COUNT);
  const openBudgets = () => router.navigate('/budgets');

  return (
    <Screen
      title={APP_NAME}
      subtitle={formatMonthYear(new Date())}
      dashboard
      overlay={<FloatingAddButton />}
    >
      <BalanceCard balanceMinor={totals.netMinor} />

      <SectionHeader title="This month" />
      <View style={styles.stats}>
        <StatCard label="Income" amountMinor={totals.incomeMinor} type="income" />
        <StatCard label="Expenses" amountMinor={totals.expenseMinor} type="expense" />
      </View>

      <BudgetSnapshotCard
        budget={
          SAMPLE_OVERALL_BUDGET
            ? { ...SAMPLE_OVERALL_BUDGET, percentUsed: samplePercentUsed(SAMPLE_OVERALL_BUDGET) }
            : null
        }
        onOpenBudgets={openBudgets}
      />

      <View style={styles.recentHeader}>
        <View style={styles.grow}>
          <SectionHeader title="Recent transactions" />
        </View>
        {recent.length > 0 ? (
          <Button
            label="See all"
            variant="ghost"
            onPress={() => router.navigate('/transactions')}
          />
        ) : null}
      </View>
      <Card>
        {recent.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No transactions yet"
            message="Tap + to add your first income or expense."
            footnote="Tip: add the money you already have as income under Other Income."
          />
        ) : (
          recent.map((transaction) => {
            const category = sampleCategory(transaction.categoryName);
            return (
              <TransactionRow
                key={transaction.id}
                type={transaction.type}
                amountMinor={transaction.amountMinor}
                categoryName={category.name}
                categoryIcon={category.icon}
                categoryColor={category.color}
                subtitle={transaction.note ?? transaction.dateLabel}
                onPress={() => router.push(`/transaction/${transaction.id}`)}
              />
            );
          })
        )}
      </Card>

      <SampleDataNote>
        Sample data. Real figures arrive with the database in Phase 3.
      </SampleDataNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: spacing.md },
  recentHeader: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
