import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { CategoryRow, SectionHeader } from '@/components/common';
import {
  AppText,
  Button,
  Card,
  ErrorBanner,
  Screen,
  SegmentedControl,
  Skeleton,
} from '@/components/ui';
import { CATEGORIES_LOAD_FAILED_MESSAGE } from '@/features/categories/components/CategoryForm';
import {
  useCategoryList,
  type CategoryListItem,
} from '@/features/categories/hooks/useCategoryData';
import type { Loadable } from '@/features/transactions/hooks/useTransactionData';
import type { TransactionType } from '@/lib/money';
import { size, spacing, useTheme } from '@/theme';

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const;

const SKELETON_ROWS = 3;

/**
 * Manage Categories — UI_UX_AND_BRANDING.md §5.9, FR-CAT-02–06, on the real database: the
 * active categories of the chosen type, and the archived ones behind "Show archived".
 */
export default function ManageCategoriesScreen() {
  const { colors } = useTheme();
  const [type, setType] = useState<TransactionType>('expense');
  const [showArchived, setShowArchived] = useState(false);
  const active = useCategoryList(type, false);
  const archived = useCategoryList(type, true);

  return (
    <Screen>
      <SegmentedControl
        options={TYPE_OPTIONS}
        value={type}
        onChange={setType}
        accessibilityLabel="Category type"
      />
      <CategoryList
        list={active}
        empty={`No active ${type === 'income' ? 'income' : 'expense'} categories`}
      />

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
        <>
          <SectionHeader title="Archived" />
          <CategoryList list={archived} empty="No archived categories" />
        </>
      ) : null}

      <Button
        label="Add category"
        variant="secondary"
        icon="add"
        onPress={() => router.push('/categories/new')}
      />
    </Screen>
  );
}

/** A list of categories with its loading, error and empty states (§3: never a blank screen). */
function CategoryList({ list, empty }: { list: Loadable<CategoryListItem[]>; empty: string }) {
  if (list.status === 'loading') {
    return (
      <View accessible accessibilityLabel="Loading" style={styles.placeholders}>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} height={size.listRowMinHeight} />
        ))}
      </View>
    );
  }
  if (list.status === 'error') {
    return <ErrorBanner message={CATEGORIES_LOAD_FAILED_MESSAGE} onRetry={list.retry} />;
  }
  if (list.data.length === 0) {
    return (
      <AppText color="textSecondary" style={styles.centered}>
        {empty}
      </AppText>
    );
  }
  return (
    <Card>
      {list.data.map((category) => (
        <CategoryRow
          key={category.id}
          name={category.name}
          icon={category.icon}
          color={category.color}
          isDefault={category.isDefault}
          onPress={() => router.push(`/categories/${category.id}`)}
        />
      ))}
    </Card>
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
  placeholders: { gap: spacing.sm },
});
