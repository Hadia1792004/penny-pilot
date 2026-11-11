import { EmptyState, FloatingAddButton, Screen } from '@/components/ui';

/** Transaction history — UI_UX_AND_BRANDING.md §5.5. */
export default function TransactionsScreen() {
  return (
    <Screen title="Transactions" overlay={<FloatingAddButton />}>
      <EmptyState
        icon="list-outline"
        title="No transactions yet"
        message="Your income and expenses will be listed here, grouped by date."
        footnote="Search, filters and sorting arrive in Phase 4."
      />
    </Screen>
  );
}
