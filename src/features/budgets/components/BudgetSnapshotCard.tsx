import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BUDGET_STATUS, Button, Card, ProgressBar, StatusChip } from '@/components/ui';
import type { BudgetFigures } from '@/lib/budgetStatus';
import { formatMinor, formatMinorForSpeech } from '@/lib/money';
import { opacity, spacing, tabularNums } from '@/theme';

type BudgetSnapshotCardProps = {
  /** The overall budget for the month Home shows (from the dashboard), or null when none applies. */
  budget: BudgetFigures | null;
  /** Opens the Budgets tab. */
  onOpenBudgets: () => void;
  /**
   * Set when Home shows a past month, e.g. "October 2026" (D-100): the card is read-only, because
   * past budgets cannot change (BR-06) and Budgets opens on the current month.
   */
  pastMonthLabel?: string;
};

/**
 * Home budget snapshot (§5.3, FR-DSH-04): spent of limit, percentage, status and progress; or a
 * "Set a monthly budget" prompt when there is no overall budget (in a past month, a note instead).
 */
export function BudgetSnapshotCard({
  budget,
  onOpenBudgets,
  pastMonthLabel,
}: BudgetSnapshotCardProps) {
  if (!budget) {
    if (pastMonthLabel) {
      return (
        <Card style={styles.card} accessible>
          <AppText variant="title">No monthly budget</AppText>
          <AppText color="textSecondary">{`None was set for ${pastMonthLabel}.`}</AppText>
        </Card>
      );
    }
    return (
      <Card style={styles.card}>
        <AppText variant="title">Set a monthly budget</AppText>
        <View style={styles.action}>
          <Button label="Go to Budgets" variant="ghost" onPress={onOpenBudgets} />
        </View>
      </Card>
    );
  }

  const { spentMinor, limitMinor, percentUsed, progress, status } = budget;
  const statusLabel = BUDGET_STATUS[status].label;
  const spoken = `Monthly budget${pastMonthLabel ? `, ${pastMonthLabel}` : ''}, ${formatMinorForSpeech(
    spentMinor,
  )} of ${formatMinorForSpeech(limitMinor)}, ${percentUsed} percent, ${statusLabel}`;
  const card = (
    <Card style={styles.card}>
      <View style={styles.title}>
        <AppText variant="title" style={styles.grow}>
          Monthly budget
        </AppText>
        <StatusChip status={status} />
      </View>
      <View style={styles.title}>
        <AppText color="textSecondary" style={[styles.grow, tabularNums]}>
          {`${formatMinor(spentMinor)} of ${formatMinor(limitMinor)}`}
        </AppText>
        <AppText variant="bodyStrong" style={tabularNums}>{`${percentUsed}%`}</AppText>
      </View>
      <ProgressBar progress={progress} status={status} accessibilityLabel="Monthly budget used" />
    </Card>
  );

  if (pastMonthLabel) {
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
      accessibilityHint="Opens Budgets"
      onPress={onOpenBudgets}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {card}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  action: { alignSelf: 'flex-start' },
  pressed: { opacity: opacity.pressed },
});
