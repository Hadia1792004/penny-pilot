import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { CategoryRow, SampleDataNote } from '@/components/common';
import { AppText, Button, Card, Screen, SegmentedControl } from '@/components/ui';
import { categoriesOfType } from '@/constants/categories';
import { sampleCategoryId } from '@/constants/sampleData';
import type { TransactionType } from '@/lib/money';
import { size, spacing, useTheme } from '@/theme';

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

/**
 * Manage Categories — UI_UX_AND_BRANDING.md §5.9. Shows the default categories; custom and
 * archived categories come from the database (Phase 3) and are managed in Phase 4.
 */
export default function ManageCategoriesScreen() {
  const { colors } = useTheme();
  const [type, setType] = useState<TransactionType>('expense');
  const [showArchived, setShowArchived] = useState(false);
  const categories = categoriesOfType(type);

  return (
    <Screen>
      <SegmentedControl
        options={TYPE_OPTIONS}
        value={type}
        onChange={setType}
        accessibilityLabel="Category type"
      />
      <Card>
        {categories.map((category) => (
          <CategoryRow
            key={category.name}
            name={category.name}
            icon={category.icon}
            color={category.color}
            isDefault
            onPress={() => router.push(`/categories/${sampleCategoryId(category.name)}`)}
          />
        ))}
      </Card>

      <View style={styles.toggle}>
        <AppText style={styles.grow}>Show archived</AppText>
        <Switch
          accessibilityLabel="Show archived"
          value={showArchived}
          onValueChange={setShowArchived}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.surface}
        />
      </View>
      {showArchived ? (
        <AppText color="textSecondary" style={styles.centered}>
          No archived categories
        </AppText>
      ) : null}

      <Button
        label="Add category"
        variant="secondary"
        icon="add"
        onPress={() => router.push('/categories/new')}
      />
      <SampleDataNote>Custom categories and archiving arrive in Phase 4.</SampleDataNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggle: {
    minHeight: size.listRowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  grow: { flex: 1 },
  centered: { textAlign: 'center' },
});
