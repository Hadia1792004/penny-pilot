import { useCallback } from 'react';

import { useAsyncData, type Loadable } from '@/features/transactions/hooks/useTransactionData';
import { monthKey, type MonthKey } from '@/lib/dates';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';
import type { BudgetInput, BudgetRemoveInput } from '@/validation/budget';

import {
  loadBudgetMonth,
  removeBudget,
  setBudget,
  type BudgetMonth,
} from '../services/budgetService';

/**
 * The budgets of `month` (FR-BUD-05–09). Reloads when the month changes, after any committed
 * write and when the app returns to the foreground (the data version), and when the current
 * month changes; while reloading it keeps showing the previous figures (APP_ARCHITECTURE.md §5.1).
 */
export function useBudgetMonth(month: MonthKey): Loadable<BudgetMonth> & { refresh: () => void } {
  const db = useDb();
  const { version, bump } = useDataVersion();
  const current = monthKey(new Date());
  const load = useCallback(() => loadBudgetMonth(db, month, new Date()), [db, month]);
  const state = useAsyncData(`${version}:${month}:${current}`, load, 'Budgets', {
    keepPrevious: true,
  });
  // Keep the previous figures only while the same month reloads, never under another month.
  if (state.status === 'ready' && state.data.month !== month) {
    return { status: 'loading', refresh: bump };
  }
  return { ...state, refresh: bump };
}

/**
 * Writes through the budget service; errors are thrown for the sheet to show. After each
 * committed write the data version increases once, so Budgets and Home reload; a failed write
 * changes nothing.
 */
export function useBudgetActions() {
  const db = useDb();
  const { bump } = useDataVersion();
  return {
    set: useCallback(
      async (input: BudgetInput) => {
        await setBudget(db, input);
        bump();
      },
      [db, bump],
    ),
    remove: useCallback(
      async (input: BudgetRemoveInput) => {
        await removeBudget(db, input);
        bump();
      },
      [db, bump],
    ),
  };
}
