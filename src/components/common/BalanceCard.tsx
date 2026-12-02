import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { formatMinor, formatMinorForSpeech } from '@/lib/money';
import { radius, spacing, useTheme } from '@/theme';

type BalanceCardProps = {
  balanceMinor: number;
  /** What the amount is; "Balance at end of October 2026" for a past month on Home (D-100). */
  label?: string;
};

/**
 * Balance card (§3.3): "Available balance" and the amount in `display`, `onPrimary` on `primary`.
 * A negative balance keeps the readable `onPrimary` colour and shows "−Rs 500" (D-47).
 */
export function BalanceCard({ balanceMinor, label = 'Available balance' }: BalanceCardProps) {
  const { colors } = useTheme();
  return (
    <Card
      style={[styles.card, { backgroundColor: colors.primary }]}
      accessible
      accessibilityLabel={`${label}, ${formatMinorForSpeech(balanceMinor)}`}
    >
      <AppText variant="label" color="onPrimary">
        {label}
      </AppText>
      <AppText variant="display" color="onPrimary" numberOfLines={1} adjustsFontSizeToFit>
        {formatMinor(balanceMinor)}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 0,
    borderRadius: radius.lg,
    gap: spacing.xs,
    paddingVertical: spacing.xl,
  },
});
