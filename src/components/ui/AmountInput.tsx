import { StyleSheet, TextInput, View } from 'react-native';

import { formatAmountInputText, type TransactionType } from '@/lib/money';
import { iconSize, spacing, typography, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

type AmountInputProps = {
  /** Display text, already cleaned by `formatAmountInputText` (e.g. "1,250.5"). */
  value: string;
  onChangeText: (text: string) => void;
  /** Colours the amount once a value is entered (§3.2). */
  type: TransactionType;
  error?: string;
};

/**
 * Large centred amount field with an "Rs" prefix and the numeric keyboard (§3.2, §5.4). Accepts
 * digits and one decimal point, at most 2 decimals, and shows thousands separators while typing.
 */
export function AmountInput({ value, onChangeText, type, error }: AmountInputProps) {
  const { colors } = useTheme();
  const amountColor =
    value === '' ? colors.textPrimary : type === 'income' ? colors.income : colors.expense;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <AppText
          variant="amountInput"
          color="textSecondary"
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          Rs
        </AppText>
        <TextInput
          accessibilityLabel="Amount in rupees"
          value={value}
          onChangeText={(text) => onChangeText(formatAmountInputText(text))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, typography.amountInput, { color: amountColor }]}
        />
      </View>
      {error ? (
        <View style={styles.error}>
          <Icon name="alert-circle-outline" size={iconSize.inline} color={colors.error} />
          <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { minWidth: spacing.xxxl, padding: 0 },
  error: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
