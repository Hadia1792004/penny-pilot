import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SampleDataNote, SectionHeader } from '@/components/common';
import { Button, Chip, SegmentedControl, Sheet } from '@/components/ui';
import { DEFAULT_CATEGORIES } from '@/constants/categories';
import { spacing } from '@/theme';

const TYPE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
] as const;

const DATE_RANGES = ['This month', 'Last month', 'Last 3 months', 'All time', 'Custom'] as const;
const SORTS = ['Newest', 'Oldest', 'Highest amount', 'Lowest amount'] as const;

type FilterType = (typeof TYPE_OPTIONS)[number]['value'];
type DateRange = (typeof DATE_RANGES)[number];
type Sort = (typeof SORTS)[number];

/** Default view: all types, every category, all time, newest first (§5.5). */
const DEFAULTS = {
  type: 'all' as FilterType,
  range: 'All time' as DateRange,
  sort: 'Newest' as Sort,
};

type FilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Called by Apply. Filtering the list arrives in Phase 4. */
  onApply: () => void;
};

/**
 * Filter and sort sheet (UI_UX_AND_BRANDING.md §5.5): type, categories (multi-select), date range
 * and sort, with Apply and Reset. Phase 2 builds the controls; filtering arrives in Phase 4.
 */
export function FilterSheet({ visible, onClose, onApply }: FilterSheetProps) {
  const [type, setType] = useState<FilterType>(DEFAULTS.type);
  const [categories, setCategories] = useState<string[]>([]);
  const [range, setRange] = useState<DateRange>(DEFAULTS.range);
  const [sort, setSort] = useState<Sort>(DEFAULTS.sort);

  const toggleCategory = (name: string) =>
    setCategories((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    );

  const reset = () => {
    setType(DEFAULTS.type);
    setCategories([]);
    setRange(DEFAULTS.range);
    setSort(DEFAULTS.sort);
  };

  return (
    <Sheet visible={visible} title="Filter and sort" onClose={onClose}>
      <View style={styles.group}>
        <SectionHeader title="Type" />
        <SegmentedControl
          options={TYPE_OPTIONS}
          value={type}
          onChange={setType}
          accessibilityLabel="Transaction type"
        />
      </View>

      <View style={styles.group}>
        <SectionHeader title="Categories" />
        <View style={styles.chips}>
          {DEFAULT_CATEGORIES.map((category) => (
            <Chip
              key={category.name}
              label={category.name}
              selected={categories.includes(category.name)}
              onPress={() => toggleCategory(category.name)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <SectionHeader title="Date range" />
        <View style={styles.chips}>
          {DATE_RANGES.map((option) => (
            <Chip
              key={option}
              label={option}
              selected={option === range}
              onPress={() => setRange(option)}
            />
          ))}
        </View>
        {range === 'Custom' ? (
          <SampleDataNote>Choosing start and end dates arrives in Phase 4.</SampleDataNote>
        ) : null}
      </View>

      <View style={styles.group}>
        <SectionHeader title="Sort" />
        <View style={styles.chips}>
          {SORTS.map((option) => (
            <Chip
              key={option}
              label={option}
              selected={option === sort}
              onPress={() => setSort(option)}
            />
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <View style={styles.action}>
          <Button label="Reset" variant="secondary" onPress={reset} />
        </View>
        <View style={styles.action}>
          <Button label="Apply" onPress={onApply} />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 },
});
