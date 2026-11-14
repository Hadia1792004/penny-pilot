import { StyleSheet, View } from 'react-native';

import type { BudgetStatus } from '@/lib/budgetStatus';
import { radius, spacing, useTheme, type ColorName } from '@/theme';

import { AppText } from './AppText';

/** Budget status (DATABASE_DESIGN.md §6.4), calculated by `budgetStatus()` in `src/lib` (D-80). */
export type { BudgetStatus };

/** Label and colour per status (UI_UX_AND_BRANDING.md §2.1, §3.3). */
export const BUDGET_STATUS: Record<BudgetStatus, { label: string; color: ColorName }> = {
  onTrack: { label: 'On track', color: 'income' },
  warning: { label: 'Warning', color: 'warning' },
  limitReached: { label: 'Limit reached', color: 'error' },
  overBudget: { label: 'Over budget', color: 'error' },
};

/** Pill with the budget status as text, so the status is never shown by colour alone (§3.3). */
export function StatusChip({ status }: { status: BudgetStatus }) {
  const { colors } = useTheme();
  const { label, color } = BUDGET_STATUS[status];
  return (
    <View style={[styles.chip, { backgroundColor: colors.surfaceAlt }]}>
      <AppText variant="label" color={color}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
});
