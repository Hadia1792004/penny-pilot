import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { formatMinor, formatMinorForSpeech } from '@/lib/money';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Balance card (§3.3): "Available balance" and the amount in `display`, `onPrimary` on `primary`.
 * A negative balance keeps the readable `onPrimary` colour and shows "−Rs 500" (D-47).
 */
export function BalanceCard({ balanceMinor }: { balanceMinor: number }) {
  const { colors } = useTheme();
  return (
    <Card
      style={[styles.card, { backgroundColor: colors.primary }]}
      accessible
      accessibilityLabel={`Available balance, ${formatMinorForSpeech(balanceMinor)}`}
    >
      <AppText variant="label" color="onPrimary">
        Available balance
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
