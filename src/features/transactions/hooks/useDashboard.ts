import { useCallback } from 'react';

import { monthKey, todayKey, type MonthKey } from '@/lib/dates';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';

import { loadDashboard, type Dashboard } from '../services/transactionService';
import { useAsyncData, type Loadable } from './useTransactionData';

/**
 * Home's figures for `month` (FR-DSH-01–03, 07, 09); `null` = the current month, which follows
 * the calendar when the date changes (D-100). Reloads whenever the data version changes (after
 * any committed write, or when the app returns to the foreground) and when the local date
 * changes; while reloading the same month it keeps showing the previous figures
 * (APP_ARCHITECTURE.md §5.1). After a month change it shows "loading" instead, so a month's
 * label never sits above another month's numbers.
 */
export function useDashboard(month: MonthKey | null): Loadable<Dashboard> & {
  refresh: () => void;
} {
  const db = useDb();
  const { version, bump } = useDataVersion();
  const today = todayKey();
  const wanted = month ?? monthKey(new Date());
  const load = useCallback(() => loadDashboard(db, new Date(), wanted), [db, wanted]);
  const state = useAsyncData(`${version}:${today}:${wanted}`, load, 'Home', {
    keepPrevious: true,
  });
  const result = state.status === 'ready' && state.data.month !== wanted ? LOADING : state;
  return { ...result, refresh: bump };
}

const LOADING: Loadable<Dashboard> = { status: 'loading' };
