import { useEffect, useState } from 'react';

import { useDataVersion } from '@/providers/DataVersionProvider';
import { useDb } from '@/providers/DatabaseProvider';

import {
  loadHeldStatus,
  loadKeptOnPhoneCount,
  NOT_HELD,
  type HeldStatus,
  type HeldTarget,
} from '../services/heldRecords';

/**
 * Whether `target`'s changes stay on this phone (D-122); not held while loading, if it cannot be
 * read, or without a target. Re-read after every committed write.
 */
export function useHeldStatus(target: HeldTarget | null): HeldStatus {
  const db = useDb();
  const { version } = useDataVersion();
  const key = target === null ? null : JSON.stringify(target);
  // The status is kept with the target it was read for, so another target never shows it.
  const [read, setRead] = useState<{ key: string; status: HeldStatus } | null>(null);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    loadHeldStatus(db, JSON.parse(key) as HeldTarget).then(
      (status) => {
        if (!cancelled) setRead({ key, status });
      },
      () => {
        if (!cancelled) setRead({ key, status: NOT_HELD });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [db, key, version]);

  return read !== null && read.key === key ? read.status : NOT_HELD;
}

/** How many records stay on this phone only (D-122); 0 while loading or if it cannot be read. */
export function useKeptOnPhoneCount(enabled: boolean): number {
  const db = useDb();
  const { version } = useDataVersion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadKeptOnPhoneCount(db).then(
      (next) => {
        if (!cancelled) setCount(next);
      },
      () => {
        if (!cancelled) setCount(0);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [db, enabled, version]);

  return enabled ? count : 0;
}
