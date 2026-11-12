import { Modal, StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button, type ButtonVariant } from './Button';

export type DialogAction = {
  label: string;
  onPress: () => void;
  /** Default `ghost`. Use `destructive` for Delete or Reset (§3.1). */
  variant?: ButtonVariant;
};

type DialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  /** Buttons, left to right; the confirming action goes last. */
  actions: DialogAction[];
  /** Called by Android Back; usually the same as Cancel (§4.1). */
  onDismiss: () => void;
};

/**
 * Confirmation dialog (§3.5), e.g. "Delete this transaction? This can't be undone." Built on
 * React Native `Modal`, which keeps TalkBack focus inside the dialog while it is open (§6).
 */
export function Dialog({ visible, title, message, actions, onDismiss }: DialogProps) {
  const { colors } = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.surface }]}>
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
          {message ? <AppText color="textSecondary">{message}</AppText> : null}
          <View style={styles.actions}>
            {actions.map((action) => (
              <Button
                key={action.label}
                label={action.label}
                variant={action.variant ?? 'ghost'}
                onPress={action.onPress}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  dialog: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
