import { Pressable, StyleSheet, View } from 'react-native';

import {
  AppText,
  BUDGET_STATUS,
  Button,
  Card,
  ProgressBar,
  StatusChip,
  type BudgetStatus,
} from '@/components/ui';
import { formatMinor, formatMinorForSpeech } from '@/lib/money';
import { opacity, spacing, tabularNums } from '@/theme';

type BudgetSnapshotCardProps = {
  /** The overall budget for the current month, or null when none is set. */
  budget: {
    spentMinor: number;
    limitMinor: number;
    percentUsed: number;
    status: BudgetStatus;
  } | null;
  /** Opens the Budgets tab. */
  onOpenBudgets: () => void;
};

/**
 * Home budget snapshot (§5.3, FR-DSH-04): spent of limit, percentage, status and progress; or a
 * "Set a monthly budget" prompt when there is no overall budget.
 */
export function BudgetSnapshotCard({ budget, onOpenBudgets }: BudgetSnapshotCardProps) {
  if (!budget) {
    return (
      <Card style={styles.card}>
        <AppText variant="title">Set a monthly budget</AppText>
        <View style={styles.action}>
          <Button label="Go to Budgets" variant="ghost" onPress={onOpenBudgets} />
        </View>
      </Card>
    );
  }

  const { spentMinor, limitMinor, percentUsed, status } = budget;
  const statusLabel = BUDGET_STATUS[status].label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Monthly budget, ${formatMinorForSpeech(spentMinor)} of ${formatMinorForSpeech(
        limitMinor,
      )}, ${percentUsed} percent, ${statusLabel}`}
      accessibilityHint="Opens Budgets"
      onPress={onOpenBudgets}
      style={({ pressed }) => pressed && styles.pressed}
    >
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
        <ProgressBar
          progress={spentMinor / limitMinor}
          status={status}
          accessibilityLabel="Monthly budget used"
        />
      </Card>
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
