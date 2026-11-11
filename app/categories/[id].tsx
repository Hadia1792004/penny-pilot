import { useLocalSearchParams } from 'expo-router';

import { EmptyState, Screen } from '@/components/ui';

/** Edit Category — UI_UX_AND_BRANDING.md §5.10. */
export default function EditCategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Screen>
      <EmptyState
        icon="create-outline"
        title={`Category ${id}`}
        message="Rename, re-icon, archive or delete a category here."
        footnote="Arrives in Phase 4."
      />
    </Screen>
  );
}
