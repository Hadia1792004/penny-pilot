import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { BUDGET_STATUS, StatusChip, type BudgetStatus } from '@/components/ui/StatusChip';
import { formatMinor, formatMinorForSpeech } from '@/lib/money';
import { MIN_TOUCH_TARGET, opacity, spacing, tabularNums, type CategoryColorToken } from '@/theme';

import { CategoryIcon } from './CategoryIcon';

type BudgetRowProps = {
  name: string;
  icon: IconName;
  color: CategoryColorToken;
  spentMinor: number;
  limitMinor: number;
  /** From the budget service (Phase 5); shown as text as well as colour (§3.3). */
  status: BudgetStatus;
  /** Opens the Set Budget sheet (current month only). */
  onPress?: () => void;
};

/** Category budget (§3.3): tile · name · "Rs 8,000 of Rs 10,000" · status chip · progress bar. */
export function BudgetRow({
  name,
  icon,
  color,
  spentMinor,
  limitMinor,
  status,
  onPress,
}: BudgetRowProps) {
  const spoken = `${name} budget, ${formatMinorForSpeech(spentMinor)} of ${formatMinorForSpeech(
    limitMinor,
  )}, ${BUDGET_STATUS[status].label}`;

  const content = (
    <>
      <View style={styles.top}>
        <CategoryIcon icon={icon} color={color} />
        <View style={styles.text}>
          {/* Wraps rather than being cut off at large font sizes (D-124). */}
          <AppText>{name}</AppText>
          <AppText variant="caption" color="textSecondary" style={tabularNums}>
            {`${formatMinor(spentMinor)} of ${formatMinor(limitMinor)}`}
          </AppText>
        </View>
        <StatusChip status={status} />
      </View>
      {/* Display only: a share of the limit, never stored or used for money (§6.5). */}
      <ProgressBar
        progress={limitMinor > 0 ? spentMinor / limitMinor : 0}
        status={status}
        accessibilityLabel={`${name} budget used`}
      />
    </>
  );

  // Read-only rows (past months) are one grouped item, not a disabled button.
  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={spoken}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: spacing.sm, minHeight: MIN_TOUCH_TARGET },
  pressed: { opacity: opacity.pressed },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
