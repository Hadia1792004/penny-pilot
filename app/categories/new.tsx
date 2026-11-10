import { EmptyState, Screen } from '@/components/ui';

/** Add Category — UI_UX_AND_BRANDING.md §5.10. */
export default function NewCategoryScreen() {
  return (
    <Screen>
      <EmptyState
        icon="color-palette-outline"
        title="New category"
        message="Choose a name, type, icon and colour for a custom category."
        footnote="Arrives in Phase 4."
      />
    </Screen>
  );
}
