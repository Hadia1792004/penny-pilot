import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Icon, type IconName } from '@/components/ui';
import { APP_NAME, APP_TAGLINE } from '@/constants/app';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { useToast } from '@/providers/ToastProvider';
import { iconSize, radius, spacing, useTheme } from '@/theme';

const VALUE_POINTS: { icon: IconName; text: string }[] = [
  { icon: 'time-outline', text: 'Track every rupee in seconds' },
  { icon: 'pie-chart-outline', text: 'Stay within your monthly budget' },
  { icon: 'lock-closed-outline', text: 'Private — your data stays on this phone' },
];

// Illustration: rising bars inside a soft circle (§5.2: simple geometric shapes).
const CIRCLE = spacing.xxxl * 3;
const BAR_WIDTH = spacing.lg;
const BAR_HEIGHTS = [spacing.xl, spacing.xxxl, spacing.xxxl + spacing.xl] as const;

/**
 * Welcome (§5.2), shown only until Get Started is tapped (FR-ONB-01, 02). Get Started saves
 * `onboarding_complete`; the root stack then replaces Welcome with Home, so Back does not return
 * here (D-58). If saving fails, a toast explains and the app still opens.
 */
export default function WelcomeScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { finish } = useOnboarding();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const getStarted = async () => {
    setSaving(true);
    const saved = await finish();
    if (!saved) showToast("Couldn't save your progress. Welcome will show again next time.");
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.xl,
        },
      ]}
    >
      <View style={styles.content}>
        <View
          style={[styles.circle, { backgroundColor: colors.primarySoft }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {BAR_HEIGHTS.map((height, index) => (
            <View
              key={height}
              style={[
                styles.bar,
                {
                  height,
                  backgroundColor:
                    index === BAR_HEIGHTS.length - 1 ? colors.accent : colors.primary,
                },
              ]}
            />
          ))}
        </View>
        <AppText variant="h1" accessibilityRole="header">
          {APP_NAME}
        </AppText>
        <AppText color="textSecondary">{APP_TAGLINE}</AppText>
        <View style={styles.points}>
          {VALUE_POINTS.map((point) => (
            <View key={point.text} style={styles.point}>
              <Icon name={point.icon} size={iconSize.nav} color={colors.primary} />
              <AppText style={styles.pointText}>{point.text}</AppText>
            </View>
          ))}
        </View>
      </View>
      <Button label="Get Started" onPress={getStarted} loading={saving} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.xl },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
    marginBottom: spacing.lg,
  },
  bar: { width: BAR_WIDTH, borderRadius: radius.sm },
  points: { alignSelf: 'stretch', gap: spacing.md, marginTop: spacing.xl },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pointText: { flex: 1 },
});
