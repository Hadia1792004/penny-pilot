import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { hasPendingChanges } from '@/db/repositories/syncRepository';
import { createFirestoreCloudStore } from '@/features/sync/services/firestoreCloudStore';
import { syncFailureOf, type SyncFailure } from '@/features/sync/services/syncErrors';
import { getFirebaseFirestore } from '@/features/sync/services/firestoreClient';
import {
  claimSyncAccount,
  getLastSyncedAt,
  syncNow,
  type CloudStore,
  type SyncSummary,
} from '@/features/sync/services/syncService';

import { useAuth } from './AuthProvider';
import { useDb } from './DatabaseProvider';
import { useDataVersion } from './DataVersionProvider';
import { useProfile } from './ProfileDatabaseProvider';

/**
 * Cloud sync for the whole app (FR-SYNC-01 … 04, D-113, D-115). It runs only for a signed-in
 * account with a verified email (the security rules require one), never blocks a screen, and
 * runs one sync at a time:
 *
 * - when the user signs in (or their email becomes verified);
 * - when the app returns to the foreground;
 * - a few seconds after a change on this phone, if anything is waiting to upload;
 * - when the user taps Sync now.
 *
 * After a sync that changed data on this phone the data screens reload (`bump`). That reload does
 * not start another sync, because nothing is then waiting to upload.
 */

export type SyncStatus =
  | { state: 'off' }
  | { state: 'needsVerification' }
  | { state: 'otherAccount' }
  | { state: 'syncing'; lastSyncedAt: string | null }
  | { state: 'idle'; lastSyncedAt: string | null; summary: SyncSummary | null }
  | { state: 'failed'; failure: SyncFailure; lastSyncedAt: string | null };

export type SyncOutcome =
  | { ok: true; summary: SyncSummary }
  | { ok: false; reason: 'off' | 'busy' | 'needsVerification' | 'otherAccount' | SyncFailure };

type SyncValue = {
  status: SyncStatus;
  syncNow: () => Promise<SyncOutcome>;
  /** Stops automatic syncs (account deletion); returns the function that allows them again. */
  pause: () => () => void;
  /** The cloud side for the signed-in account, or `null` (account deletion needs it). */
  cloudStore: () => CloudStore | null;
};

const SyncContext = createContext<SyncValue | null>(null);

/** Seconds after a change on the phone before an automatic upload. */
export const AUTO_SYNC_DELAY_MS = 5_000;

function defaultCreateStore(uid: string): CloudStore | null {
  const firestore = getFirebaseFirestore();
  return firestore ? createFirestoreCloudStore(firestore, uid) : null;
}

type SyncProviderProps = {
  children: ReactNode;
  /** Builds the cloud side for an account; replaceable in tests. */
  createStore?: (uid: string) => CloudStore | null;
  /** Delay before an automatic upload after a change; shorter in tests. */
  delayMs?: number;
};

export function SyncProvider({
  children,
  createStore = defaultCreateStore,
  delayMs = AUTO_SYNC_DELAY_MS,
}: SyncProviderProps) {
  const db = useDb();
  const auth = useAuth();
  const { version, bump } = useDataVersion();
  const [status, setStatus] = useState<SyncStatus>({ state: 'off' });
  const running = useRef(false);
  const pausedCount = useRef(0);

  const profile = useProfile();
  const { role } = profile.selection;
  const { holdProfile } = profile;
  const getUid = auth.getAccountUid;
  const signedInUid = auth.status === 'signedIn' ? getUid() : null;
  // Only on the signed-in account's own database (D-122): never on a guest file, including the
  // moment between signing in and the profile switch.
  const uid = role.kind === 'account' && role.uid === signedInUid ? signedInUid : null;
  const signedIn = uid !== null;
  const verified = signedIn && auth.status === 'signedIn' && auth.account.emailVerified;

  // The latest values for callbacks that outlive a render; written after each render.
  const latest = useRef({ signedIn, verified, uid });
  useEffect(() => {
    latest.current = { signedIn, verified, uid };
  });

  const cloudStore = useCallback((): CloudStore | null => {
    const current = latest.current.uid;
    return current ? createStore(current) : null;
  }, [createStore]);

  const run = useCallback(async (): Promise<SyncOutcome> => {
    const { signedIn: isSignedIn, verified: isVerified, uid: accountUid } = latest.current;
    if (!isSignedIn || !accountUid) return { ok: false, reason: 'off' };
    if (!isVerified) return { ok: false, reason: 'needsVerification' };
    if (running.current || pausedCount.current > 0) return { ok: false, reason: 'busy' };
    const store = createStore(accountUid);
    if (!store) return { ok: false, reason: 'off' };
    running.current = true;
    // The whole run, network requests included, keeps this profile's database open: a switch
    // (sign-out, another account) closes it only after the last write of the run (D-122).
    const release = holdProfile();
    try {
      if ((await claimSyncAccount(db, accountUid)) === 'otherAccount') {
        setStatus({ state: 'otherAccount' });
        return { ok: false, reason: 'otherAccount' };
      }
      setStatus({ state: 'syncing', lastSyncedAt: await getLastSyncedAt(db) });
      const summary = await syncNow(db, store);
      setStatus({ state: 'idle', lastSyncedAt: await getLastSyncedAt(db), summary });
      if (summary.downloaded + summary.conflicts > 0) bump();
      return { ok: true, summary };
    } catch (error) {
      const failure = syncFailureOf(error);
      if (__DEV__ && failure === 'unknown') console.error('Sync failed (unknown).');
      setStatus({ state: 'failed', failure, lastSyncedAt: await getLastSyncedAt(db) });
      return { ok: false, reason: failure };
    } finally {
      running.current = false;
      release();
    }
  }, [createStore, db, bump, holdProfile]);

  // Signing in, out, or verifying the email.
  // Started from a timer, not during the render's commit, so the screen appears first.
  useEffect(() => {
    if (!signedIn) return;
    const timer = setTimeout(() => void run(), 0);
    return () => clearTimeout(timer);
  }, [signedIn, verified, uid, run]);

  // Back in the foreground: other phones may have changed something.
  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && previous !== 'active' && latest.current.signedIn) void run();
      previous = next;
    });
    return () => subscription.remove();
  }, [run]);

  // A change on this phone: upload it a few seconds later.
  const firstVersion = useRef(version);
  useEffect(() => {
    if (version === firstVersion.current || !latest.current.signedIn) return;
    const timer = setTimeout(() => {
      void hasPendingChanges(db).then((pending) => (pending ? run() : undefined));
    }, delayMs);
    return () => clearTimeout(timer);
  }, [version, db, delayMs, run]);

  const pause = useCallback(() => {
    pausedCount.current += 1;
    let resumed = false;
    return () => {
      if (resumed) return;
      resumed = true;
      pausedCount.current -= 1;
    };
  }, []);

  // Without an account, or before the email is verified, the status says so whatever ran last.
  const shown = useMemo<SyncStatus>(
    () => (!signedIn ? { state: 'off' } : !verified ? { state: 'needsVerification' } : status),
    [signedIn, verified, status],
  );

  const value = useMemo(
    () => ({ status: shown, syncNow: run, pause, cloudStore }),
    [shown, run, pause, cloudStore],
  );
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncValue {
  const value = useContext(SyncContext);
  if (!value) throw new Error('useSync must be used inside SyncProvider');
  return value;
}
