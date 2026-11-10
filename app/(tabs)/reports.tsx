import { EmptyState, Screen } from '@/components/ui';

/** Reports — UI_UX_AND_BRANDING.md §5.7. */
export default function ReportsScreen() {
  return (
    <Screen title="Reports">
      <EmptyState
        icon="bar-chart-outline"
        title="No transactions in this period"
        message="Weekly and monthly charts of your income and spending will appear here."
        footnote="Reports and charts arrive in Phase 6."
      />
    </Screen>
  );
}
