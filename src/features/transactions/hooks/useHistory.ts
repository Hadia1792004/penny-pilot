import { useCallback, useEffect, useState } from 'react';

import type { Category } from '@/db/repositories/categoryRepository';
import { listAllCategories } from '@/features/categories/services/categoryService';
import { todayKey } from '@/lib/dates';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';

import type { HistoryFilters } from '../services/query';
import { loadHistory, type History } from '../services/transactionService';
import { useAsyncData, type Loadable } from './useTransactionData';

/** How long search waits after the last key press (UI_UX_AND_BRANDING.md §5.5). */
export const SEARCH_DELAY_MS = 300;

/** `value`, but only after it has stopped changing for `delayMs`. */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

/**
 * The history for `filters` (FR-HIS-01–08). Reloads when the filters change, after any committed
 * write (the data version) and when the local date changes; while reloading it keeps showing the
 * previous results, so typing in search does not blank the list. `filters` must be stable
 * (state or memoised).
 */
export function useHistory(filters: HistoryFilters): Loadable<History> {
  const db = useDb();
  const { version } = useDataVersion();
  const today = todayKey();
  const load = useCallback(() => loadHistory(db, filters, new Date()), [db, filters]);
  return useAsyncData(`${version}:${today}:${JSON.stringify(filters)}`, load, 'The history', {
    keepPrevious: true,
  });
}

/** Every category, active and archived, for the filter sheet and the filter chips (§5.5). */
export function useHistoryCategories(): Loadable<Category[]> {
  const db = useDb();
  const { version } = useDataVersion();
  const load = useCallback(() => listAllCategories(db), [db]);
  return useAsyncData(String(version), load, 'Categories');
}
