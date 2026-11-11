import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategoryTile, SampleDataNote, SectionHeader } from '@/components/common';
import {
  AmountInput,
  AppText,
  Button,
  Icon,
  Screen,
  SegmentedControl,
  TextField,
} from '@/components/ui';
import { categoriesOfType, type DefaultCategory } from '@/constants/categories';
import { NOTE_MAX_LENGTH } from '@/constants/limits';
import type { TransactionType } from '@/lib/money';
import { useToast } from '@/providers/ToastProvider';
import { iconSize, radius, size, spacing, useTheme } from '@/theme';

const GRID_COLUMNS = 4;

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

export type TransactionFormValues = {
  type: TransactionType;
  /** Amount as shown in the field, e.g. "1,250". */
  amountText: string;
  categoryName: string | null;
  note: string;
  /** Display label of the date, e.g. "Today". */
  dateLabel: string;
};

const NEW_TRANSACTION: TransactionFormValues = {
  type: 'expense',
  amountText: '',
  categoryName: null,
  note: '',
  dateLabel: 'Today',
};

/** Splits the category list into rows of four, padding the last row so tiles keep their width. */
function gridRows(categories: DefaultCategory[]): (DefaultCategory | null)[][] {
  const rows: (DefaultCategory | null)[][] = [];
  for (let start = 0; start < categories.length; start += GRID_COLUMNS) {
    const row: (DefaultCategory | null)[] = categories.slice(start, start + GRID_COLUMNS);
    while (row.length < GRID_COLUMNS) row.push(null);
    rows.push(row);
  }
  return rows;
}

/**
 * Add / Edit Transaction form (UI_UX_AND_BRANDING.md §5.4), static in Phase 2: the fields work,
 * but saving, validation messages and the date picker arrive with the database in Phase 3.
 */
export function TransactionForm({
  initial = NEW_TRANSACTION,
}: {
  initial?: TransactionFormValues;
}) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [type, setType] = useState(initial.type);
  const [amountText, setAmountText] = useState(initial.amountText);
  const [categoryName, setCategoryName] = useState(initial.categoryName);
  const [note, setNote] = useState(initial.note);
  const categories = categoriesOfType(type);

  const changeType = (next: TransactionType) => {
    if (next === type) return;
    setType(next);
    // Switching type clears the category, with a brief hint (§5.4, TC-TXN-04).
    if (categoryName) {
      setCategoryName(null);
      showToast(`Choose ${next === 'income' ? 'an income' : 'an expense'} category`);
    }
  };

  return (
    <Screen
      footer={
        <>
          <Button label="Save" onPress={() => showToast('Saving arrives in Phase 3.')} />
          <SampleDataNote>
            Static form. Saving, validation and the date picker arrive in Phase 3.
          </SampleDataNote>
        </>
      }
    >
      <SegmentedControl
        options={TYPE_OPTIONS}
        value={type}
        onChange={changeType}
        accessibilityLabel="Transaction type"
      />
      <AmountInput value={amountText} onChangeText={setAmountText} type={type} />

      <View style={styles.categoryHeader}>
        <View style={styles.grow}>
          <SectionHeader title="Category" />
        </View>
        <Button label="Manage" variant="ghost" onPress={() => router.push('/categories')} />
      </View>
      {categories.length === 0 ? (
        <AppText color="textSecondary">
          {`No active ${type === 'income' ? 'income' : 'expense'} categories`}
        </AppText>
      ) : (
        <View style={styles.grid}>
          {gridRows(categories).map((row) => (
            <View key={row.map((category) => category?.name).join('|')} style={styles.gridRow}>
              {row.map((category, index) =>
                category ? (
                  <CategoryTile
                    key={category.name}
                    name={category.name}
                    icon={category.icon}
                    color={category.color}
                    selected={category.name === categoryName}
                    onPress={() => setCategoryName(category.name)}
                  />
                ) : (
                  <View key={`empty-${index}`} style={styles.grow} />
                ),
              )}
            </View>
          ))}
        </View>
      )}

      <View style={styles.field}>
        <AppText variant="label" color="textSecondary">
          Date
        </AppText>
        <View
          accessible
          accessibilityLabel={`Date, ${initial.dateLabel}`}
          style={[styles.date, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
        >
          <Icon name="calendar-outline" size={iconSize.tile} color={colors.textSecondary} />
          <AppText>{initial.dateLabel}</AppText>
        </View>
      </View>

      <TextField
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder="Optional"
        maxLength={NOTE_MAX_LENGTH}
        showCounter
        multiline
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  categoryHeader: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  grid: { gap: spacing.sm },
  gridRow: { flexDirection: 'row', gap: spacing.sm },
  field: { gap: spacing.xs },
  date: {
    minHeight: size.inputHeight,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
});
