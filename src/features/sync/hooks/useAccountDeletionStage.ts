import { useEffect, useState } from 'react';

import type { DeletionStage } from '@/db/profileDatabase';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';

import { getAccountDeletionStage } from '../services/syncService';

/**
 * The stage of an unfinished account deletion on this profile's database (D-123), or `null`;
 * re-read after every committed write (a deletion or restore bumps the data version). `null`
 * while loading, if it cannot be read, or when not `enabled`.
 */
export function useAccountDeletionStage(enabled: boolean): DeletionStage | null {
  const db = useDb();
  const { version } = useDataVersion();
  const [stage, setStage] = useState<DeletionStage | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getAccountDeletionStage(db).then(
      (next) => {
        if (!cancelled) setStage(next);
      },
      () => {
        if (!cancelled) setStage(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [db, enabled, version]);

  return enabled ? stage : null;
}
