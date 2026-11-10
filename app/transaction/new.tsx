import { EmptyState, Screen } from '@/components/ui';

/** Add Transaction (modal) — UI_UX_AND_BRANDING.md §5.4. */
export default function NewTransactionScreen() {
  return (
    <Screen>
      <EmptyState
        icon="add-circle-outline"
        title="Add a transaction"
        message="Record an expense or income with its amount, category, date and note."
        footnote="The form arrives in Phase 3. Swipe down or press Back to close."
      />
    </Screen>
  );
}
