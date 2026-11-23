import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { APP_NAME } from '@/constants/app';
import { spacing, useTheme } from '@/theme';

type DatabaseErrorViewProps = {
  onRetry: () => void;
  /** True while the database is being opened again; the button shows a spinner. */
  retrying?: boolean;
};

/** Message from UI_UX_AND_BRANDING.md §5.1 — it never offers Reset. */
export const DATABASE_ERROR_MESSAGE = `${APP_NAME} couldn't open your data. Your data has not been changed or deleted. Tap Try again. If the problem continues, close and reopen the app.`;

/**
 * Full-screen view shown instead of the app when the database cannot be opened or migrated
 * (§5.1, APP_ARCHITECTURE.md §3.1). The only action is Try again.
 */
export function DatabaseErrorView({ onRetry, retrying = false }: DatabaseErrorViewProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
    >
      <View accessible accessibilityRole="alert">
        <AppText style={styles.message}>{DATABASE_ERROR_MESSAGE}</AppText>
      </View>
      <Button label="Try again" onPress={onRetry} loading={retrying} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  message: { textAlign: 'center' },
});
