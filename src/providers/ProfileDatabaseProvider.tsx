import { router, type Href } from 'expo-router';
import { openDatabaseAsync } from 'expo-sqlite';
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { ProfileStatusView } from '@/components/common';
import { createExpoDbClient, openExpoDb } from '@/db/expoClient';
import { runMigrations } from '@/db/migrate';
import { backupBeforeMigration } from '@/db/migrationBackup';
import { MIGRATIONS } from '@/db/migrations';
import {
  checkProfile,
  DEVICE_DATABASE_NAME,
  PROFILE_MARKER_KEYS,
  selectProfileDatabase,
  type ProfileCheck,
  type ProfileRole,
  type ProfileSelection,
} from '@/db/profileDatabase';
import { getProfileMarkers, setSyncState } from '@/db/repositories/syncRepository';
import { trackClient, type TrackedClient } from '@/db/trackedClient';
import { createSyncGate, type SyncGate } from '@/features/sync/services/syncGate';

import { useAuth } from './AuthProvider';
import {
  ProfileDatabaseContextProvider,
  useDeviceDatabase,
  type OpenedDatabase,
} from './DatabaseProvider';
import { useOnboarding } from './OnboardingProvider';
import { useToast } from './ToastProvider';

/**
 * Opens the database of the current profile — the guest's or the signed-in account's — and
 * provides it as `useDb()` (D-122). Guest records and each account's records live in different
 * files (`src/db/profileDatabase.ts`), so a profile can never show or sync another's records.
 *
 * Switching (sign-in, sign-out, account deletion) always goes: show the loading view, which
 * unmounts every screen → wait for any hold (account deletion) and for every query still running
 * → close the old connection → open the new file and check whom it belongs to, before migrating
 * → migrate (with its pre-migration copy) → mount the screens again. If the new file cannot be
 * opened or may not be shown, a recovery view replaces the app; the old profile's screens are
 * already gone.
 */

/** What the action that starts a switch wants afterwards; applied only if the switch succeeds. */
export type SwitchIntent = {
  /** Where to land after the screens are mounted again (default: the stack's first screen). */
  route?: Href;
  toast?: string;
  /** Saves or clears the Welcome flag before the screens mount, so nothing flashes. */
  onboarding?: 'complete' | 'restart';
};

type ProfileValue = {
  selection: ProfileSelection;
  /** Registers what to do after the next switch; call before signing in or out. */
  expectSwitch: (intent: SwitchIntent) => void;
  /** Forgets the registered intent (the sign-in or sign-out failed). */
  cancelSwitch: () => void;
  /** Keeps the current database open until the returned function is called. */
  holdProfile: () => () => void;
  /** This database's sync gate (D-123): one sync at a time; deletion waits for it. */
  syncGate: SyncGate;
};

type FailureReason = 'error' | Exclude<ProfileCheck, 'ok'>;

type ProfileState =
  | { status: 'switching' }
  | {
      status: 'ready';
      selection: ProfileSelection;
      client: TrackedClient['client'];
      syncGate: SyncGate;
    }
  | { status: 'failed'; reason: FailureReason };

type Current = {
  selection: ProfileSelection;
  tracked: TrackedClient;
  /** `null` when the profile uses the device connection, which is never closed here. */
  connection: OpenedDatabase | null;
  /** Made with the connection, so it outlives `SyncProvider`, which mounts again on a switch. */
  syncGate: SyncGate;
};

class ProfileRefusedError extends Error {
  readonly reason: Exclude<ProfileCheck, 'ok'>;

  constructor(reason: Exclude<ProfileCheck, 'ok'>) {
    super(`The profile database may not be opened (${reason}).`);
    this.name = 'ProfileRefusedError';
    this.reason = reason;
  }
}

const ProfileContext = createContext<ProfileValue | null>(null);

async function closeQuietly(connection: OpenedDatabase): Promise<void> {
  try {
    await connection.closeAsync();
  } catch {
    // Closing may fail after an error; nothing more can be done.
  }
}

function sameRole(a: ProfileRole, b: ProfileRole): boolean {
  return a.kind === b.kind && (a.kind === 'guest' || (b.kind === 'account' && a.uid === b.uid));
}

type ProfileDatabaseProviderProps = {
  children: ReactNode;
  /** Opens a profile file other than `hisaab.db`; tests pass a fake. */
  open?: (name: string) => Promise<OpenedDatabase>;
};

export function ProfileDatabaseProvider({
  children,
  open = openDatabaseAsync,
}: ProfileDatabaseProviderProps) {
  const device = useDeviceDatabase();
  const auth = useAuth();
  const onboarding = useOnboarding();
  const { showToast } = useToast();
  const [state, setState] = useState<ProfileState>({ status: 'switching' });
  const [attempt, setAttempt] = useState(0);

  // The role the auth state asks for; `null` while the saved session is still being read.
  const accountUid = auth.status === 'signedIn' ? auth.getAccountUid() : null;
  const role: ProfileRole | null =
    auth.status === 'loading'
      ? null
      : auth.status === 'signedIn'
        ? { kind: 'account', uid: accountUid ?? '' }
        : { kind: 'guest' };
  const roleKey = role === null ? null : role.kind === 'guest' ? 'guest' : `account:${role.uid}`;

  const latest = useRef({ device, onboarding, open, role });
  useEffect(() => {
    latest.current = { device, onboarding, open, role };
  });

  const current = useRef<Current | null>(null);
  const intent = useRef<SwitchIntent | null>(null);
  const arrival = useRef<SwitchIntent | null>(null);
  const generation = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const holds = useRef(0);
  const holdWaiters = useRef<(() => void)[]>([]);
  const commitWaiters = useRef<(() => void)[]>([]);
  // Whether `current` is on screen; a failed switch leaves it closed or unmounted.
  const mounted = useRef(false);

  // Resolves the switch's wait once the loading view is on screen (every screen unmounted).
  useEffect(() => {
    if (state.status !== 'ready') for (const done of commitWaiters.current.splice(0)) done();
  }, [state]);

  const showLoading = () =>
    new Promise<void>((resolve) => {
      mounted.current = false;
      commitWaiters.current = [...commitWaiters.current, resolve];
      setState({ status: 'switching' });
    });

  const holdsReleased = () =>
    holds.current === 0
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          holdWaiters.current = [...holdWaiters.current, resolve];
        });

  /** Opens and checks `selection`'s file; throws `ProfileRefusedError` when it may not be shown. */
  const openProfile = async (selection: ProfileSelection): Promise<Current> => {
    const { device: deviceDb, open: openFile } = latest.current;
    if (selection.name === DEVICE_DATABASE_NAME) {
      const markers = await getProfileMarkers(deviceDb.client);
      const verdict = checkProfile(markers, selection.role);
      if (verdict !== 'ok') throw new ProfileRefusedError(verdict);
      // An unfinished account deletion stays marked: Settings asks what to do (D-123).
      return {
        selection,
        tracked: trackClient(deviceDb.client),
        connection: null,
        syncGate: createSyncGate(),
      };
    }
    const connection = await openFile(selection.name);
    try {
      // Checked before the start-up PRAGMAs and migrations, so a refused file is not changed.
      const before = checkProfile(
        await getProfileMarkers(createExpoDbClient(connection)),
        selection.role,
      );
      if (before !== 'ok') throw new ProfileRefusedError(before);
      const client = await openExpoDb(connection);
      await runMigrations(client, MIGRATIONS, undefined, (fromVersion) =>
        backupBeforeMigration(client, connection.databasePath, fromVersion),
      );
      const markers = await getProfileMarkers(client);
      const after = checkProfile(markers, selection.role);
      if (after !== 'ok') throw new ProfileRefusedError(after);
      // An account's own file names its owner from the start, before any sync (never hisaab.db).
      if (markers.accountUid === null && selection.role.kind === 'account') {
        await setSyncState(client, PROFILE_MARKER_KEYS.accountUid, selection.role.uid);
      }
      return { selection, tracked: trackClient(client), connection, syncGate: createSyncGate() };
    } catch (error) {
      await closeQuietly(connection);
      throw error;
    }
  };

  const runSwitch = async (target: ProfileRole, request: number) => {
    if (request !== generation.current) return;
    const { device: deviceDb, onboarding: welcome } = latest.current;
    let selection: ProfileSelection;
    try {
      const owner = (await getProfileMarkers(deviceDb.client)).accountUid;
      selection = selectProfileDatabase(owner, target);
    } catch (error) {
      if (__DEV__) console.error('The profile could not be chosen.', error);
      intent.current = null;
      await showLoading();
      setState({ status: 'failed', reason: 'error' });
      return;
    }
    const previous = current.current;
    // Already on screen: nothing to do. After a failed switch it is opened (and mounted) again.
    if (
      mounted.current &&
      previous &&
      previous.selection.name === selection.name &&
      sameRole(previous.selection.role, target)
    ) {
      return;
    }

    // 1. Unmount every screen. 2. Let a hold and running queries finish. 3. Close.
    await showLoading();
    await holdsReleased();
    if (previous) {
      await previous.tracked.drain();
      if (previous.connection) await closeQuietly(previous.connection);
      current.current = null;
    }
    if (request !== generation.current) return;

    // 4. Open and check. 5. Mount.
    try {
      const opened = await openProfile(selection);
      if (request !== generation.current) {
        if (opened.connection) await closeQuietly(opened.connection);
        return;
      }
      current.current = opened;
      const wanted = intent.current;
      intent.current = null;
      if (wanted?.onboarding === 'complete') await welcome.finish();
      if (wanted?.onboarding === 'restart') await welcome.restart();
      arrival.current = wanted;
      mounted.current = true;
      setState({
        status: 'ready',
        selection,
        client: opened.tracked.client,
        syncGate: opened.syncGate,
      });
    } catch (error) {
      intent.current = null;
      if (error instanceof ProfileRefusedError) {
        setState({ status: 'failed', reason: error.reason });
      } else {
        if (__DEV__) console.error('The profile database could not be opened.', error);
        setState({ status: 'failed', reason: 'error' });
      }
    }
  };

  /**
   * One switch; never rejects. An unexpected error shows the recovery view (Try again, Log out),
   * never the loading view for ever, and the next switch still runs. A connection that could not
   * be closed stays in `current`, so the next switch closes it first.
   */
  const switchTo = async (target: ProfileRole, request: number) => {
    try {
      await runSwitch(target, request);
    } catch (error) {
      if (__DEV__) console.error('The profile could not be switched.', error);
      intent.current = null;
      mounted.current = false;
      if (request === generation.current) setState({ status: 'failed', reason: 'error' });
    }
  };

  useEffect(() => {
    const target = latest.current.role;
    if (target === null) return;
    generation.current += 1;
    const request = generation.current;
    // `catch` as well: whatever happens, the queue moves on to the next switch.
    queue.current = queue.current.then(() => switchTo(target, request)).catch(() => {});
    // switchTo reads everything else through refs; only the role and Try again start a switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleKey, attempt]);

  // Closes the connection when the app unmounts.
  useEffect(
    () => () => {
      const last = current.current;
      current.current = null;
      if (last?.connection) {
        const connection = last.connection;
        void last.tracked.drain().then(() => closeQuietly(connection));
      }
    },
    [],
  );

  // After the screens are mounted again: the toast and the landing screen of the intent.
  useEffect(() => {
    if (state.status !== 'ready') return;
    const landing = arrival.current;
    arrival.current = null;
    if (!landing) return;
    if (landing.toast) showToast(landing.toast);
    if (landing.route) router.navigate(landing.route);
  }, [state, showToast]);

  const expectSwitch = useCallback((next: SwitchIntent) => {
    intent.current = next;
  }, []);
  const cancelSwitch = useCallback(() => {
    intent.current = null;
  }, []);
  const holdProfile = useCallback(() => {
    holds.current += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holds.current -= 1;
      if (holds.current === 0) for (const done of holdWaiters.current.splice(0)) done();
    };
  }, []);

  const signOut = auth.signOut;
  const logOut = useCallback(() => {
    intent.current = { onboarding: 'restart', toast: 'Logged out' };
    void signOut();
  }, [signOut]);

  const selection = state.status === 'ready' ? state.selection : null;
  const syncGate = state.status === 'ready' ? state.syncGate : null;
  const value = useMemo<ProfileValue | null>(
    () =>
      selection && syncGate
        ? { selection, expectSwitch, cancelSwitch, holdProfile, syncGate }
        : null,
    [selection, syncGate, expectSwitch, cancelSwitch, holdProfile],
  );

  if (state.status === 'ready') {
    return (
      <ProfileContext.Provider value={value}>
        <ProfileDatabaseContextProvider value={state.client}>
          <Fragment key={state.selection.name}>{children}</Fragment>
        </ProfileDatabaseContextProvider>
      </ProfileContext.Provider>
    );
  }
  if (state.status === 'failed') {
    const signedIn = auth.status === 'signedIn';
    return (
      <ProfileStatusView
        status={state.reason}
        onRetry={() => setAttempt((count) => count + 1)}
        onLogOut={signedIn ? logOut : undefined}
      />
    );
  }
  return <ProfileStatusView status="loading" />;
}

/** The current profile and the switch controls (D-122). */
export function useProfile(): ProfileValue {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile must be used inside ProfileDatabaseProvider.');
  return value;
}
