import { useLocalSearchParams } from 'expo-router';

import { EmptyState, Screen } from '@/components/ui';
import { sampleCategoryById } from '@/constants/sampleData';
import { CategoryForm } from '@/features/categories/components/CategoryForm';

/** Edit Category — UI_UX_AND_BRANDING.md §5.10, for the (default) sample categories. */
export default function EditCategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const category = sampleCategoryById(id);

  if (!category) {
    return (
      <Screen>
        <EmptyState
          icon="help-circle-outline"
          title="Category not found"
          message="This category doesn't exist."
        />
      </Screen>
    );
  }
  return <CategoryForm category={category} />;
}
