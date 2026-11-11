import { EmptyState, Screen } from '@/components/ui';
import { formatMonthYear } from '@/lib/dates';

/** Budgets — UI_UX_AND_BRANDING.md §5.6. */
export default function BudgetsScreen() {
  return (
    <Screen title="Budgets" subtitle={formatMonthYear(new Date())}>
      <EmptyState
        icon="pie-chart-outline"
        title="No budgets yet"
        message="Set a monthly budget to see how your spending compares."
        footnote="Budget management arrives in Phase 5."
      />
    </Screen>
  );
}
