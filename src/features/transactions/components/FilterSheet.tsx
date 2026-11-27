import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/common';
import { AppText, Button, Chip, Icon, SegmentedControl, Sheet } from '@/components/ui';
import { EARLIEST_TRANSACTION_DATE } from '@/constants/limits';
import type { Category } from '@/db/repositories/categoryRepository';
import { formatShortDate, monthRange, parseDateKey, toDateKey, todayKey } from '@/lib/dates';
import type { TransactionType } from '@/lib/money';
import { iconSize, opacity, radius, size, spacing, useTheme } from '@/theme';

import {
  DEFAULT_HISTORY_FILTERS,
  isValidCustomRange,
  keepCategoriesOfType,
  RANGE_LABELS,
  SORT_LABELS,
  type HistoryFilters,
  type HistorySort,
} from '../services/query';

const TYPE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
] as const;

const PRESET_RANGES = ['thisMonth', 'lastMonth', 'last3Months', 'allTime'] as const;
const SORTS: readonly HistorySort[] = ['newest', 'oldest', 'highest', 'lowest'];

/** Shown when a custom range starts after it ends (UI_UX_AND_BRANDING.md §5.5, TC-HIS-07). */
export const RANGE_ORDER_MESSAGE = 'Start date must be before end date';

type FilterSheetProps = {
  /** The filters in use; the sheet edits a copy until Apply. */
  initial: HistoryFilters;
  /** Every category, active and archived (history keeps archived ones). */
  categories: readonly Category[];
  onClose: () => void;
  onApply: (filters: HistoryFilters) => void;
};

/**
 * Filter and sort sheet (UI_UX_AND_BRANDING.md §5.5, FR-HIS-03–06): type, categories
 * (multi-select), date range with custom start and end dates, and sort. It edits a draft:
 * Apply uses it, Reset returns it to the default view, and closing discards it. Mount it only
 * while open, so each opening starts from `initial`.
 */
export function FilterSheet({ initial, categories, onClose, onApply }: FilterSheetProps) {
  const [draft, setDraft] = useState<HistoryFilters>(initial);
  const custom = typeof draft.range === 'object' ? draft.range : null;
  const rangeValid = custom === null || isValidCustomRange(custom);
  const typeOf = (id: number) => categories.find((category) => category.id === id)?.type;

  const changeType = (type: HistoryFilters['type']) =>
    setDraft((current) => ({
      ...current,
      type,
      categoryIds: keepCategoriesOfType(current.categoryIds, type, typeOf),
    }));

  const toggleCategory = (id: number) =>
    setDraft((current) => ({
      ...current,
      categoryIds: current.categoryIds.includes(id)
        ? current.categoryIds.filter((other) => other !== id)
        : [...current.categoryIds, id],
    }));

  const chooseCustom = () => {
    if (custom) return;
    // Starts as this month so far; the user moves either end (D-66).
    const today = todayKey();
    setDraft((current) => ({
      ...current,
      range: { start: monthRange(new Date()).start, end: today },
    }));
  };

  // With type All the categories are grouped by type (names may repeat across types, D-66).
  const groups: { type: TransactionType; title: string | null }[] =
    draft.type === 'all'
      ? [
          { type: 'expense', title: 'Expense' },
          { type: 'income', title: 'Income' },
        ]
      : [{ type: draft.type, title: null }];

  return (
    <Sheet visible title="Filter and sort" onClose={onClose}>
      <View style={styles.group}>
        <SectionHeader title="Type" />
        <SegmentedControl
          options={TYPE_OPTIONS}
          value={draft.type}
          onChange={changeType}
          accessibilityLabel="Transaction type"
        />
      </View>

      <SectionHeader title="Categories" />
      {groups.map((group) => (
        <View key={group.type} style={styles.group}>
          {group.title ? (
            <AppText variant="caption" color="textSecondary">
              {group.title}
            </AppText>
          ) : null}
          <View style={styles.chips}>
            {categories
              .filter((category) => category.type === group.type)
              .map((category) => (
                <Chip
                  key={category.id}
                  label={category.isArchived ? `${category.name} (archived)` : category.name}
                  selected={draft.categoryIds.includes(category.id)}
                  onPress={() => toggleCategory(category.id)}
                />
              ))}
          </View>
        </View>
      ))}

      <View style={styles.group}>
        <SectionHeader title="Date range" />
        <View style={styles.chips}>
          {PRESET_RANGES.map((option) => (
            <Chip
              key={option}
              label={RANGE_LABELS[option]}
              selected={draft.range === option}
              onPress={() => setDraft((current) => ({ ...current, range: option }))}
            />
          ))}
          <Chip label="Custom" selected={custom !== null} onPress={chooseCustom} />
        </View>
        {custom ? (
          <>
            <View style={styles.dates}>
              <DateField
                label="Start date"
                value={custom.start}
                invalid={!rangeValid}
                onChange={(start) =>
                  setDraft((current) => ({ ...current, range: { ...custom, start } }))
                }
              />
              <DateField
                label="End date"
                value={custom.end}
                invalid={!rangeValid}
                onChange={(end) =>
                  setDraft((current) => ({ ...current, range: { ...custom, end } }))
                }
              />
            </View>
            {rangeValid ? null : (
              <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
                {RANGE_ORDER_MESSAGE}
              </AppText>
            )}
          </>
        ) : null}
      </View>

      <View style={styles.group}>
        <SectionHeader title="Sort" />
        <View style={styles.chips}>
          {SORTS.map((option) => (
            <Chip
              key={option}
              label={SORT_LABELS[option]}
              selected={draft.sort === option}
              onPress={() => setDraft((current) => ({ ...current, sort: option }))}
            />
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <View style={styles.action}>
          <Button
            label="Reset"
            variant="secondary"
            onPress={() => setDraft({ ...DEFAULT_HISTORY_FILTERS, search: draft.search })}
          />
        </View>
        <View style={styles.action}>
          <Button label="Apply" disabled={!rangeValid} onPress={() => onApply(draft)} />
        </View>
      </View>
    </Sheet>
  );
}

/** A date button that opens the Android date picker (1 Jan 2000 … today, D-17). */
function DateField({
  label,
  value,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  invalid: boolean;
  onChange: (date: string) => void;
}) {
  const { colors } = useTheme();
  const open = () =>
    DateTimePickerAndroid.open({
      value: parseDateKey(value) ?? new Date(),
      mode: 'date',
      minimumDate: parseDateKey(EARLIEST_TRANSACTION_DATE) ?? undefined,
      maximumDate: new Date(),
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(toDateKey(date));
      },
    });
  return (
    <View style={styles.dateField}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${formatShortDate(value)}`}
        accessibilityHint="Opens the date picker"
        onPress={open}
        style={({ pressed }) => [
          styles.date,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: invalid ? colors.error : colors.border,
          },
          pressed && styles.pressed,
        ]}
      >
        <Icon name="calendar-outline" size={iconSize.tile} color={colors.textSecondary} />
        <AppText>{formatShortDate(value)}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dates: { flexDirection: 'row', gap: spacing.md },
  dateField: { flex: 1, gap: spacing.xs },
  pressed: { opacity: opacity.pressed },
  date: {
    minHeight: size.inputHeight,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 },
});
