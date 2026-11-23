import { Image, StyleSheet, View } from 'react-native';

import { AppText, Card, Screen } from '@/components/ui';
import { APP_NAME, APP_TAGLINE, APP_VERSION } from '@/constants/app';
import { radius, spacing } from '@/theme';

const ICON_SIZE = 72;

/** About — UI_UX_AND_BRANDING.md §5.11. */
export default function AboutScreen() {
  return (
    <Screen>
      <View style={styles.hero}>
        <Image
          source={require('@/assets/images/icon.png')}
          style={styles.icon}
          accessibilityIgnoresInvertColors
        />
        <AppText variant="h1">{APP_NAME}</AppText>
        <AppText color="textSecondary">{APP_TAGLINE}</AppText>
        <AppText variant="caption" color="textMuted">
          Version {APP_VERSION}
        </AppText>
      </View>

      <Card style={styles.section}>
        <AppText variant="title">What {APP_NAME} does</AppText>
        <AppText color="textSecondary">
          {APP_NAME} helps you record daily income and expenses in Pakistani Rupees, stay within
          monthly budgets, and understand your spending.
        </AppText>
      </Card>

      <Card style={styles.section}>
        <AppText variant="title">Your data</AppText>
        <AppText color="textSecondary">
          Your data is stored on this phone. If you sign in, it is also copied to your {APP_NAME}{' '}
          cloud copy (Firebase, in Doha, Qatar), and comes back when you sign in again. The copy on
          this phone is not encrypted. Without an account, uninstalling {APP_NAME} deletes all your
          data.
        </AppText>
      </Card>

      <Card style={styles.section}>
        <AppText variant="title">Built with</AppText>
        <AppText color="textSecondary">React Native, Expo, TypeScript, SQLite</AppText>
      </Card>

      <Card style={styles.section}>
        <AppText variant="title">Credits</AppText>
        {/* Details confirmed by the student (16 Nov 2026), completing D-42; no supervisor line. */}
        <AppText color="textSecondary">
          Developed by Hadia Hassan, Computer Engineering Technology, International Islamic
          University Islamabad
        </AppText>
      </Card>

      <Card style={styles.section}>
        <AppText variant="title">Open-source licences</AppText>
        <AppText color="textSecondary">
          {APP_NAME} is built with open-source software, including the Inter typeface (SIL Open Font
          License 1.1) and Ionicons (MIT License).
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
  },
  section: { gap: spacing.sm },
});
