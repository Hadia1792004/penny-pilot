import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { formatMinor, formatMinorForSpeech, type TransactionType } from '@/lib/money';
import { iconSize, spacing, tabularNums, useTheme } from '@/theme';

type StatCardProps = {
  /** E.g. "Income" or "Expenses". */
  label: string;
  amountMinor: number;
  type: TransactionType;
};

/**
 * Small label + `h2` amount with a coloured icon: arrow-down-circle for income, arrow-up-circle
 * for expenses (§3.3). The label says which it is, so the colour is not the only cue.
 */
export function StatCard({ label, amountMinor, type }: StatCardProps) {
  const { colors } = useTheme();
  const color = type === 'income' ? colors.income : colors.expense;
  return (
    <Card
      style={styles.card}
      accessible
      accessibilityLabel={`${label}, ${formatMinorForSpeech(amountMinor)}`}
    >
      <View style={styles.label}>
        <Icon
          name={type === 'income' ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'}
          size={iconSize.tile}
          color={color}
        />
        <AppText variant="label" color="textSecondary">
          {label}
        </AppText>
      </View>
      <AppText variant="h2" style={tabularNums} numberOfLines={1} adjustsFontSizeToFit>
        {formatMinor(amountMinor)}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, gap: spacing.xs },
  label: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
