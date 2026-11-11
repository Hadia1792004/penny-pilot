import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BudgetRow, SampleDataNote, SectionHeader } from '@/components/common';
import {
  AppText,
  BUDGET_STATUS,
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  ProgressBar,
  Screen,
  StatusChip,
} from '@/components/ui';
import { categoriesOfType } from '@/constants/categories';
import {
  SAMPLE_CATEGORY_BUDGETS,
  SAMPLE_OVERALL_BUDGET,
  sampleCategory,
  sampleIsOverAllocated,
  sampleRemaining,
  type SampleBudget,
} from '@/constants/sampleData';
import {
  SetBudgetSheet,
  type BudgetSheetTarget,
} from '@/features/budgets/components/SetBudgetSheet';
import { formatMonthYear } from '@/lib/dates';
import { formatMinor, formatMinorForSpeech } from '@/lib/money';
import { useToast } from '@/providers/ToastProvider';
import { iconSize, opacity, radius, spacing, tabularNums, useTheme } from '@/theme';

const limitText = (budget: SampleBudget) => formatMinor(budget.limitMinor).replace('Rs ', '');

/** Budgets — UI_UX_AND_BRANDING.md §5.6, with Phase 2 sample data for the current month. */
export default function BudgetsScreen() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [sheet, setSheet] = useState<BudgetSheetTarget | null>(null);
  const month = formatMonthYear(new Date());
  const overall = SAMPLE_OVERALL_BUDGET;
  const categoryBudgets = SAMPLE_CATEGORY_BUDGETS;
  const hasBudgets = overall !== null || categoryBudgets.length > 0;

  const budgetedNames = new Set(categoryBudgets.map((budget) => budget.categoryName));
  const unbudgetedExpenseCategories = categoriesOfType('expense')
    .map((category) => category.name)
    .filter((name) => !budgetedNames.has(name));
  const overAllocated = sampleIsOverAllocated(overall, categoryBudgets);

  const closeSheet = (message: string) => {
    setSheet(null);
    showToast(message);
  };

  return (
    <Screen title="Budgets">
      <View style={styles.monthSwitcher}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Previous month"
          onPress={() => showToast('Past months arrive in Phase 5.')}
        />
        <AppText variant="title" accessibilityRole="header">
          {month}
        </AppText>
        {/* There is no month after the current one (§5.6). */}
        <IconButton
          icon="chevron-forward"
          accessibilityLabel="Next month"
          onPress={() => {}}
          disabled
        />
      </View>

      {!hasBudgets ? (
        <EmptyState
          icon="pie-chart-outline"
          title="No budgets yet"
          message="Set a monthly budget to see how your spending compares."
          action={{
            label: 'Set overall budget',
            onPress: () => setSheet({ kind: 'overall', limitText: '', isNew: true }),
          }}
        />
      ) : (
        <>
          {overall ? (
            <OverallBudgetCard
              budget={overall}
              onPress={() =>
                setSheet({ kind: 'overall', limitText: limitText(overall), isNew: false })
              }
            />
          ) : (
            <Button
              label="Set overall budget"
              variant="secondary"
              onPress={() => setSheet({ kind: 'overall', limitText: '', isNew: true })}
            />
          )}

          {overAllocated ? (
            <View
              accessible
              style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.info }]}
            >
              <Icon name="information-circle-outline" size={iconSize.nav} color={colors.info} />
              <AppText style={styles.grow}>
                Your category budgets add up to more than your overall budget.
              </AppText>
            </View>
          ) : null}

          <SectionHeader title="Category budgets" />
          {categoryBudgets.length > 0 ? (
            <Card>
              {categoryBudgets.map((budget) => {
                const name = budget.categoryName ?? '';
                const category = sampleCategory(name);
                return (
                  <BudgetRow
                    key={name}
                    name={name}
                    icon={category.icon}
                    color={category.color}
                    spentMinor={budget.spentMinor}
                    limitMinor={budget.limitMinor}
                    status={budget.status}
                    onPress={() =>
                      setSheet({
                        kind: 'category',
                        categoryName: name,
                        limitText: limitText(budget),
                      })
                    }
                  />
                );
              })}
            </Card>
          ) : null}
          {unbudgetedExpenseCategories.length > 0 ? (
            <Button
              label="Add category budget"
              variant="secondary"
              icon="add"
              onPress={() =>
                setSheet({ kind: 'newCategory', choices: unbudgetedExpenseCategories })
              }
            />
          ) : null}
          <SampleDataNote>Sample data. Budgets and past months arrive in Phase 5.</SampleDataNote>
        </>
      )}

      <SetBudgetSheet
        target={sheet}
        monthLabel={month}
        onClose={() => setSheet(null)}
        onSave={() => closeSheet('Saving budgets arrives in Phase 5.')}
        onRemove={() => closeSheet('Removing budgets arrives in Phase 5.')}
      />
    </Screen>
  );
}

/** Overall budget card (§5.6): spent / limit, remaining or "Rs X over", progress, status. */
function OverallBudgetCard({ budget, onPress }: { budget: SampleBudget; onPress: () => void }) {
  const remaining = sampleRemaining(budget);
  const balanceText =
    remaining < 0 ? `${formatMinor(-remaining)} over` : `${formatMinor(remaining)} remaining`;
  const spokenBalance =
    remaining < 0
      ? `${formatMinorForSpeech(-remaining)} over`
      : `${formatMinorForSpeech(remaining)} remaining`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Overall budget, ${formatMinorForSpeech(budget.spentMinor)} of ${formatMinorForSpeech(
        budget.limitMinor,
      )}, ${spokenBalance}, ${BUDGET_STATUS[budget.status].label}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.overall}>
        <View style={styles.row}>
          <AppText variant="title" style={styles.grow}>
            Overall budget
          </AppText>
          <StatusChip status={budget.status} />
        </View>
        <AppText variant="h2" style={tabularNums}>
          {`${formatMinor(budget.spentMinor)} of ${formatMinor(budget.limitMinor)}`}
        </AppText>
        <AppText color={remaining < 0 ? 'error' : 'textSecondary'} style={tabularNums}>
          {balanceText}
        </AppText>
        <ProgressBar
          progress={budget.spentMinor / budget.limitMinor}
          status={budget.status}
          accessibilityLabel="Overall budget used"
        />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthSwitcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overall: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  pressed: { opacity: opacity.pressed },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
