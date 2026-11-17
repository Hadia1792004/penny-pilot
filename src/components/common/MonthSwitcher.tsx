import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { spacing } from '@/theme';

type MonthSwitcherProps = {
  /** The month shown, e.g. "November 2026". */
  label: string;
  /** Under the label, e.g. "This month"; omitted when `onCurrent` is set. */
  caption?: string;
  onPrevious: () => void;
  onNext: () => void;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  /** When set, a "Back to this month" button is shown (Home in a past month, D-100). */
  onCurrent?: () => void;
};

/**
 * Month switcher on Home (§5.3, FR-DSH-08, D-100): ‹ previous, the month as a header, next ›.
 * The buttons are the TalkBack and no-gesture way to change month; swiping is the shortcut.
 */
export function MonthSwitcher({
  label,
  caption,
  onPrevious,
  onNext,
  previousDisabled = false,
  nextDisabled = false,
  onCurrent,
}: MonthSwitcherProps) {
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <IconButton
          icon="chevron-back"
          accessibilityLabel="Previous month"
          onPress={onPrevious}
          disabled={previousDisabled}
        />
        <View style={styles.center}>
          <AppText variant="title" accessibilityRole="header" accessible numberOfLines={1}>
            {label}
          </AppText>
          {caption && !onCurrent ? (
            <AppText variant="caption" color="textSecondary">
              {caption}
            </AppText>
          ) : null}
        </View>
        <IconButton
          icon="chevron-forward"
          accessibilityLabel="Next month"
          onPress={onNext}
          disabled={nextDisabled}
        />
      </View>
      {onCurrent ? (
        <View style={styles.current}>
          <Button label="Back to this month" variant="ghost" onPress={onCurrent} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.xs, paddingHorizontal: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { flex: 1, alignItems: 'center' },
  current: { alignSelf: 'center' },
});
