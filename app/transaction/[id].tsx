import { useLocalSearchParams } from 'expo-router';

import { EmptyState, Screen } from '@/components/ui';

/** Edit Transaction — UI_UX_AND_BRANDING.md §5.4. */
export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Screen>
      <EmptyState
        icon="create-outline"
        title={`Transaction ${id}`}
        message="Editing and deleting a transaction will happen here."
        footnote="Arrives in Phase 3."
      />
    </Screen>
  );
}
