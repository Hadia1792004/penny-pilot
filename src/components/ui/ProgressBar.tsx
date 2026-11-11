import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';

import { duration, radius, size, useTheme } from '@/theme';

import { BUDGET_STATUS, type BudgetStatus } from './StatusChip';

type ProgressBarProps = {
  /** Share of the limit used, 0–1. Values outside the range are clamped (over budget = full). */
  progress: number;
  /** Fill colour follows the budget status (§3.3); the status text is shown next to the bar. */
  status: BudgetStatus;
  /** What is measured, e.g. "Food & Groceries budget used". */
  accessibilityLabel: string;
};

/**
 * 8 dp progress bar (§3.3). The fill animates once on entry (≤ 300 ms) unless Android's
 * "Remove animations" setting is on (§2.6).
 */
export function ProgressBar({ progress, status, accessibilityLabel }: ProgressBarProps) {
  const { colors } = useTheme();
  const clamped = Math.min(Math.max(progress, 0), 1);
  const [fill] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;
      if (reduceMotion) {
        fill.setValue(clamped);
      } else {
        Animated.timing(fill, {
          toValue: clamped,
          duration: duration.progressFillMs,
          useNativeDriver: false,
        }).start();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fill, clamped]);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.floor(clamped * 100) }}
      style={[styles.track, { backgroundColor: colors.surfaceAlt }]}
    >
      <Animated.View
        testID="progress-fill"
        style={[
          styles.fill,
          {
            backgroundColor: colors[BUDGET_STATUS[status].color],
            width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: size.progressBar, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
