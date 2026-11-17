import { useEffect, useState, type ReactNode } from 'react';

import { getThemeSetting } from '@/features/settings/services/settingsService';
import { useThemePreference } from '@/theme';

import { useDb } from './DatabaseProvider';

/**
 * Applies the saved theme once the database is open (APP_ARCHITECTURE.md §3.1, D-91). Nothing
 * renders until it is known, so the splash stays and the app never flashes in the wrong theme. If
 * the setting cannot be read, the app continues with System: the theme is not user data.
 */
export function ThemeSettingProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const { applyPreference } = useThemePreference();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getThemeSetting(db).then(
      (theme) => {
        if (cancelled) return;
        applyPreference(theme);
        setLoaded(true);
      },
      (error: unknown) => {
        if (__DEV__) console.error('The theme setting could not be read.', error);
        if (!cancelled) setLoaded(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [db, applyPreference]);

  return loaded ? children : null;
}
