import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';

/**
 * Marks a Phase 2 screen that shows hard-coded sample data (D-40), so screenshots are never taken
 * for real figures. Removed when the screen reads real data (Phase 3 onward).
 */
export function SampleDataNote({ children }: { children: string }) {
  return (
    <AppText variant="caption" color="textMuted" style={styles.note}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  note: { textAlign: 'center' },
});
