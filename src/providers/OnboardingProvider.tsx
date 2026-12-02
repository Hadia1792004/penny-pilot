import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { DatabaseErrorView } from '@/components/common';

import { useDeviceSettings } from './DatabaseProvider';

type OnboardingState =
  | { status: 'loading'; retrying: boolean }
  | { status: 'ready'; complete: boolean }
  | { status: 'error' };

type OnboardingValue = {
  /** Whether Welcome has been left; decides between Welcome and the app (D-58, D-121). */
  complete: boolean;
  /**
   * Saves the flag and switches to the app. Resolves `false` if saving failed: the app still
   * opens, and Welcome appears again on the next launch (UI_UX_AND_BRANDING.md §5.2).
   */
  finish: () => Promise<boolean>;
  /**
   * Clears the flag after logging out, so Welcome shows again (D-121). Resolves `false` if saving
   * failed: Welcome still shows now, and the app may open on Home on the next launch.
   */
  restart: () => Promise<boolean>;
};

type OnboardingProviderProps = {
  children: ReactNode;
  /** Called when the flag has been read — the root layout hides the splash. */
  onReady?: () => void;
};

const OnboardingContext = createContext<OnboardingValue | null>(null);

/**
 * Reads `onboarding_complete` once the database is ready (APP_ARCHITECTURE.md §3.1). Nothing
 * renders until it is known, so the splash stays and Home never flashes before Welcome. A read
 * failure shows the database error view with Try again.
 */
export function OnboardingProvider({ children, onReady }: OnboardingProviderProps) {
  const settings = useDeviceSettings();
  const [state, setState] = useState<OnboardingState>({ status: 'loading', retrying: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    settings.isOnboardingComplete().then(
      (complete) => {
        if (!cancelled) setState({ status: 'ready', complete });
      },
      (error: unknown) => {
        if (__DEV__) console.error('The onboarding setting could not be read.', error);
        if (!cancelled) setState({ status: 'error' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [settings, attempt]);

  const settled = state.status !== 'loading';
  useEffect(() => {
    if (settled) onReady?.();
  }, [settled, onReady]);

  const retry = useCallback(() => {
    setState({ status: 'loading', retrying: true });
    setAttempt((current) => current + 1);
  }, []);

  const finish = useCallback(async () => {
    try {
      await settings.completeOnboarding();
      return true;
    } catch (error) {
      if (__DEV__) console.error('The onboarding setting could not be saved.', error);
      return false;
    } finally {
      setState({ status: 'ready', complete: true });
    }
  }, [settings]);

  const restart = useCallback(async () => {
    try {
      await settings.restartOnboarding();
      return true;
    } catch (error) {
      if (__DEV__) console.error('The onboarding setting could not be saved.', error);
      return false;
    } finally {
      setState({ status: 'ready', complete: false });
    }
  }, [settings]);

  const complete = state.status === 'ready' && state.complete;
  const value = useMemo(() => ({ complete, finish, restart }), [complete, finish, restart]);

  if (state.status === 'ready') {
    return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
  }
  if (state.status === 'error' || state.retrying) {
    return <DatabaseErrorView onRetry={retry} retrying={state.status === 'loading'} />;
  }
  return null;
}

export function useOnboarding(): OnboardingValue {
  const value = useContext(OnboardingContext);
  if (!value) throw new Error('useOnboarding must be used inside OnboardingProvider.');
  return value;
}
