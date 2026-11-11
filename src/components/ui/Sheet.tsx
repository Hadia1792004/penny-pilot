import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { elevation, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type SheetProps = {
  visible: boolean;
  title: string;
  /** Called by the close button, a tap outside the sheet, and Android Back (§4.1). */
  onClose: () => void;
  children: ReactNode;
};

/**
 * Bottom sheet built on React Native `Modal` (TECH_STACK_AND_LIBRARIES.md §3.3): `surface`
 * background, 24 dp top corners, elevation 12 (§2.4), dimmed `overlay` behind it.
 */
export function Sheet({ visible, title, onClose, children }: SheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityLabel="Close"
          // TalkBack users close the sheet with the Close button instead.
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.lg },
          ]}
        >
          <View style={styles.header}>
            <AppText variant="h2" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
            <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    elevation: elevation.sheet,
    paddingTop: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  title: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
});
