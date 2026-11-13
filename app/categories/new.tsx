import { CategoryForm } from '@/features/categories/components/CategoryForm';
import { useCategoryActions } from '@/features/categories/hooks/useCategoryData';

/** Add Category — UI_UX_AND_BRANDING.md §5.10, FR-CAT-02. */
export default function NewCategoryScreen() {
  const { create } = useCategoryActions();
  return <CategoryForm onSave={create} />;
}
