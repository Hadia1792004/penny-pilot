import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { spacing, tabularNums } from '@/theme';

type SectionHeaderProps = {
  title: string;
  /** Optional trailing text, e.g. a daily total (§3.3). */
  trailing?: string;
};

/** Section title in `label` / `textSecondary`, with an optional trailing total (§3.3). */
export function SectionHeader({ title, trailing }: SectionHeaderProps) {
  return (
    <View style={styles.header} accessible accessibilityRole="header">
      <AppText variant="label" color="textSecondary" style={styles.title}>
        {title}
      </AppText>
      {trailing ? (
        <AppText variant="label" color="textSecondary" style={tabularNums}>
          {trailing}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
});
