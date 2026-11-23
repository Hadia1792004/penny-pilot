import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BudgetRow, SectionHeader } from '@/components/common';
import {
  AppText,
  BUDGET_STATUS,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Icon,
  IconButton,
  ProgressBar,
  Screen,
  Skeleton,
  StatusChip,
} from '@/components/ui';
import { toCategoryVisual } from '@/features/categories/categoryVisual';
import {
  SetBudgetSheet,
  type BudgetSheetTarget,
} from '@/features/budgets/components/SetBudgetSheet';
import { useBudgetActions, useBudgetMonth } from '@/features/budgets/hooks/useBudgets';
import { deletesOnPhoneOnly, HELD_RECORD_MESSAGES } from '@/features/sync/heldRecordText';
import { useHeldStatus } from '@/features/sync/hooks/useHeldStatus';
import type { BudgetFigures, BudgetMonth } from '@/features/budgets/services/budgetService';
import { formatBudgetRemaining, formatBudgetRemainingForSpeech } from '@/lib/budgetStatus';
import { addMonths, formatMonthKey, monthKey, type MonthKey } from '@/lib/dates';
import { formatMinor, formatMinorForSpeech } from '@/lib/money';
import { useToast } from '@/providers/ToastProvider';
import { iconSize, opacity, radius, size, spacing, tabularNums, useTheme } from '@/theme';

/** The earliest month the switcher reaches: transactions start on 1 Jan 2000 (D-17, D-82). */
const EARLIEST_BUDGET_MONTH = '2000-01';

const SKELETON_ROWS = 3;

/**
 * Budgets — UI_UX_AND_BRANDING.md §5.6, FR-BUD-01–10, on the real database. The current month can
 * be changed through the Set Budget sheet; earlier months are read-only (BR-06, FR-BUD-08).
 */
export default function BudgetsScreen() {
  const { showToast } = useToast();
  const currentMonth = monthKey(new Date());
  const [month, setMonth] = useState<MonthKey>(currentMonth);
  const budgets = useBudgetMonth(month);
  const { set, remove } = useBudgetActions();
  const [sheet, setSheet] = useState<BudgetSheetTarget | null>(null);
  // The current month's record a change writes; held records stay on this phone (D-122).
  const held = useHeldStatus(
    sheet === null || sheet.kind === 'newCategory'
      ? null
      : {
          kind: 'budget',
          categoryId: sheet.kind === 'category' ? sheet.categoryId : null,
          month: currentMonth,
        },
  );

  const finish = (message: string) => {
    setSheet(null);
    showToast(message);
  };

  return (
    <Screen
      title="Budgets"
      onRefresh={budgets.refresh}
      refreshing={budgets.status === 'ready' && budgets.refreshing === true}
    >
      <View style={styles.monthSwitcher}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Previous month"
          onPress={() => setMonth(addMonths(month, -1))}
          disabled={month <= EARLIEST_BUDGET_MONTH}
        />
        <AppText variant="title" accessibilityRole="header">
          {formatMonthKey(month)}
        </AppText>
        {/* There is no month after the current one (§5.6). */}
        <IconButton
          icon="chevron-forward"
          accessibilityLabel="Next month"
          onPress={() => setMonth(addMonths(month, 1))}
          disabled={month >= currentMonth}
        />
      </View>

      {month < currentMonth ? <Notice>Past months can&apos;t be edited</Notice> : null}

      {budgets.status === 'error' ? (
        <ErrorBanner message="Couldn't load your budgets." onRetry={budgets.retry} />
      ) : null}
      {budgets.status !== 'ready' ? <BudgetPlaceholders /> : null}
      {budgets.status === 'ready' ? <BudgetContent data={budgets.data} onOpen={setSheet} /> : null}

      <SetBudgetSheet
        target={sheet}
        monthLabel={formatMonthKey(currentMonth)}
        onClose={() => setSheet(null)}
        held={held}
        onSave={async (input) => {
          await set(input);
          finish('Budget saved');
        }}
        onRemove={async (input) => {
          await remove(input);
          finish(deletesOnPhoneOnly(held) ? HELD_RECORD_MESSAGES.deletedToast : 'Budget removed');
        }}
      />
    </Screen>
  );
}

/** The month's budgets; buttons and taps only in the current month (BR-06). */
function BudgetContent({
  data,
  onOpen,
}: {
  data: BudgetMonth;
  onOpen: (target: BudgetSheetTarget) => void;
}) {
  const { overall, categories, editable, availableCategories } = data;
  const setOverall = () => onOpen({ kind: 'overall', limitMinor: null });

  if (overall === null && categories.length === 0) {
    return editable ? (
      <EmptyState
        icon="pie-chart-outline"
        title="No budgets yet"
        message="Set a monthly budget to see how your spending compares."
        action={{ label: 'Set overall budget', onPress: setOverall }}
      />
    ) : (
      <EmptyState
        icon="pie-chart-outline"
        title={`No budgets in ${formatMonthKey(data.month)}`}
        message="No budget was set for this month."
      />
    );
  }

  return (
    <>
      {overall ? (
        <OverallBudgetCard
          budget={overall}
          onPress={
            editable ? () => onOpen({ kind: 'overall', limitMinor: overall.limitMinor }) : undefined
          }
        />
      ) : editable ? (
        <Button label="Set overall budget" variant="secondary" onPress={setOverall} />
      ) : null}

      {data.overAllocated ? (
        <Notice>Your category budgets add up to more than your overall budget.</Notice>
      ) : null}

      <SectionHeader title="Category budgets" />
      {categories.length > 0 ? (
        <Card>
          {categories.map((budget) => {
            const visual = toCategoryVisual({
              icon: budget.categoryIcon,
              color: budget.categoryColor,
            });
            return (
              <BudgetRow
                key={budget.categoryId}
                name={budget.categoryName}
                icon={visual.icon}
                color={visual.color}
                spentMinor={budget.spentMinor}
                limitMinor={budget.limitMinor}
                status={budget.status}
                onPress={
                  editable
                    ? () =>
                        onOpen({
                          kind: 'category',
                          categoryId: budget.categoryId,
                          categoryName: budget.categoryName,
                          limitMinor: budget.limitMinor,
                        })
                    : undefined
                }
              />
            );
          })}
        </Card>
      ) : null}
      {editable && availableCategories.length > 0 ? (
        <Button
          label="Add category budget"
          variant="secondary"
          icon="add"
          onPress={() => onOpen({ kind: 'newCategory', choices: availableCategories })}
        />
      ) : null}
    </>
  );
}

/** Informational notice (§5.6): icon and text, never colour alone. */
function Notice({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      style={[styles.notice, { backgroundColor: colors.surface, borderColor: colors.info }]}
    >
      <Icon name="information-circle-outline" size={iconSize.nav} color={colors.info} />
      <AppText style={styles.grow}>{children}</AppText>
    </View>
  );
}

/** Shown while the month loads or after a failure: placeholders, never wrong numbers. */
function BudgetPlaceholders() {
  return (
    <View accessible accessibilityLabel="Loading" style={styles.placeholders}>
      <Skeleton height={size.listRowMinHeight * 2} />
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <Skeleton key={index} height={size.listRowMinHeight} />
      ))}
    </View>
  );
}

/**
 * Overall budget card (§5.6): spent / limit, remaining or "Rs X over", progress, status. A button
 * in the current month; one read-only item in past months.
 */
function OverallBudgetCard({ budget, onPress }: { budget: BudgetFigures; onPress?: () => void }) {
  const spoken = `Overall budget, ${formatMinorForSpeech(budget.spentMinor)} of ${formatMinorForSpeech(
    budget.limitMinor,
  )}, ${formatBudgetRemainingForSpeech(budget.remainingMinor)}, ${BUDGET_STATUS[budget.status].label}`;

  const card = (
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
      <AppText color={budget.remainingMinor < 0 ? 'error' : 'textSecondary'} style={tabularNums}>
        {formatBudgetRemaining(budget.remainingMinor)}
      </AppText>
      <ProgressBar
        progress={budget.progress}
        status={budget.status}
        accessibilityLabel="Overall budget used"
      />
    </Card>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={spoken}>
        {card}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {card}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthSwitcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  placeholders: { gap: spacing.md },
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
