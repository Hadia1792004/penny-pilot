import { useLocalSearchParams } from 'expo-router';

import { AppText, EmptyState, ErrorBanner, Screen } from '@/components/ui';
import {
  CATEGORIES_LOAD_FAILED_MESSAGE,
  CategoryForm,
} from '@/features/categories/components/CategoryForm';
import { useCategory, useCategoryActions } from '@/features/categories/hooks/useCategoryData';
import { useHeldStatus } from '@/features/sync/hooks/useHeldStatus';

/** A positive whole-number id from the route, or `null` for anything else. */
function parseId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** Edit Category — UI_UX_AND_BRANDING.md §5.10, FR-CAT-04–06, on the real database. */
export default function EditCategoryScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = parseId(params.id);
  const loaded = useCategory(id);
  const { update, archive, restore, remove } = useCategoryActions();
  const held = useHeldStatus(id === null ? null : { kind: 'category', id });

  if (loaded.status === 'loading') {
    return (
      <Screen>
        <AppText color="textSecondary">Loading…</AppText>
      </Screen>
    );
  }
  if (loaded.status === 'error') {
    return (
      <Screen>
        <ErrorBanner message={CATEGORIES_LOAD_FAILED_MESSAGE} onRetry={loaded.retry} />
      </Screen>
    );
  }
  if (!loaded.data || id === null) {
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

  return (
    <CategoryForm
      editing={loaded.data}
      held={held}
      onSave={({ name, icon, color }) => update(id, { name, icon, color })}
      onArchive={() => archive(id)}
      onRestore={() => restore(id)}
      onDelete={() => remove(id)}
    />
  );
}
