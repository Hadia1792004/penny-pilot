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

type DataVersion = {
  /** Increases after every committed change; data screens reload when it changes. */
  version: number;
  /** Call once after a write has committed (APP_ARCHITECTURE.md §5.1). */
  bump: () => void;
};

const DataVersionContext = createContext<DataVersion | null>(null);

/**
 * Data refresh (APP_ARCHITECTURE.md §5.1, FR-DSH-07): a counter that hooks increase after a
 * successful create, edit or delete, and that also increases whenever the app returns to the
 * foreground — so "today", the current month and long-open screens are re-read.
 */
export function DataVersionProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((current) => current + 1), []);
  // May be null or undefined at start-up; anything but 'active' counts as not in the foreground.
  const previousState = useRef<string | null | undefined>(AppState.currentState);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      const wasInBackground = previousState.current !== 'active';
      previousState.current = next;
      if (next === 'active' && wasInBackground) bump();
    });
    return () => subscription.remove();
  }, [bump]);

  const value = useMemo(() => ({ version, bump }), [version, bump]);
  return <DataVersionContext.Provider value={value}>{children}</DataVersionContext.Provider>;
}

export function useDataVersion(): DataVersion {
  const value = useContext(DataVersionContext);
  if (!value) throw new Error('useDataVersion must be used inside DataVersionProvider.');
  return value;
}
