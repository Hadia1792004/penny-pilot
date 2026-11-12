import { useCallback } from 'react';

import { todayKey } from '@/lib/dates';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';

import { loadDashboard, type Dashboard } from '../services/transactionService';
import { useAsyncData, type Loadable } from './useTransactionData';

/**
 * Home's figures (FR-DSH-01–03, 07). Reloads whenever the data version changes (after any
 * committed write, or when the app returns to the foreground) and when the local date changes;
 * while reloading it keeps showing the previous figures (APP_ARCHITECTURE.md §5.1).
 */
export function useDashboard(): Loadable<Dashboard> & { refresh: () => void } {
  const db = useDb();
  const { version, bump } = useDataVersion();
  const today = todayKey();
  const load = useCallback(() => loadDashboard(db, new Date()), [db]);
  const state = useAsyncData(`${version}:${today}`, load, 'Home', { keepPrevious: true });
  return { ...state, refresh: bump };
}
