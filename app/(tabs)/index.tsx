import { StyleSheet } from 'react-native';

import { AppText, Card, EmptyState, FloatingAddButton, Screen } from '@/components/ui';
import { APP_NAME } from '@/constants/app';
import { formatMonthYear } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';

/** Home (Dashboard) — UI_UX_AND_BRANDING.md §5.3. Real figures arrive in Phase 3. */
export default function HomeScreen() {
  const { colors } = useTheme();

  return (
    <Screen title={APP_NAME} subtitle={formatMonthYear(new Date())} overlay={<FloatingAddButton />}>
      <Card style={[styles.balanceCard, { backgroundColor: colors.primary }]}>
        <AppText variant="label" color="onPrimary">
          Available balance
        </AppText>
        <AppText variant="display" color="onPrimary">
          Rs 0
        </AppText>
      </Card>
      <Card>
        <EmptyState
          icon="receipt-outline"
          title="No transactions yet"
          message="Tap + to add your first income or expense."
          footnote="Saving transactions arrives in Phase 3."
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  balanceCard: {
    borderWidth: 0,
    borderRadius: radius.lg,
    gap: spacing.xs,
    paddingVertical: spacing.xl,
  },
});
