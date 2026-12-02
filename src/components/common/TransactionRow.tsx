import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/components/ui/Icon';
import {
  formatTransactionAmount,
  formatTransactionAmountForSpeech,
  type TransactionType,
} from '@/lib/money';
import { opacity, size, spacing, tabularNums, type CategoryColorToken } from '@/theme';

import { CategoryIcon } from './CategoryIcon';

type TransactionRowProps = {
  type: TransactionType;
  amountMinor: number;
  categoryName: string;
  categoryIcon: IconName;
  categoryColor: CategoryColorToken;
  /** Second line: the note, or the date when there is no note (§3.3). */
  subtitle?: string;
  onPress: () => void;
};

/**
 * Transaction in a list (§3.3): category tile · category name and note/date · amount, right
 * aligned with "+" (income) or "−" (expense). TalkBack reads it as one item starting with the
 * spoken amount, e.g. "Expense, 1,250 rupees, Food & Groceries, Lunch" (§6).
 */
export function TransactionRow({
  type,
  amountMinor,
  categoryName,
  categoryIcon,
  categoryColor,
  subtitle,
  onPress,
}: TransactionRowProps) {
  const spoken = [formatTransactionAmountForSpeech(amountMinor, type), categoryName, subtitle]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint="Opens the transaction to edit it"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <CategoryIcon icon={categoryIcon} color={categoryColor} />
      <View style={styles.text}>
        {/* Wraps rather than being cut off at large font sizes (D-124); the note stays one line. */}
        <AppText>{categoryName}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <AppText variant="title" color={type === 'income' ? 'income' : 'expense'} style={tabularNums}>
        {formatTransactionAmount(amountMinor, type)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.listRowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
  text: { flex: 1, gap: spacing.xxs },
});
