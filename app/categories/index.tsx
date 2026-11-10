import { router } from 'expo-router';

import { Card, EmptyState, ListRow, Screen } from '@/components/ui';

/** Manage Categories — UI_UX_AND_BRANDING.md §5.9. */
export default function ManageCategoriesScreen() {
  return (
    <Screen>
      <EmptyState
        icon="pricetags-outline"
        title="Your categories"
        message="Default and custom income and expense categories will be listed here."
        footnote="Category management arrives in Phase 4."
      />
      <Card>
        <ListRow
          icon="add-outline"
          label="Add category"
          onPress={() => router.push('/categories/new')}
        />
      </Card>
    </Screen>
  );
}
