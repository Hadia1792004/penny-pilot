import { useCallback } from 'react';

import { useDb } from '@/providers/DatabaseProvider';
import { useThemePreference, type ThemePreference } from '@/theme';

import { saveThemeSetting } from '../services/settingsService';

/**
 * The theme choice (FR-SET-01). `choose` saves first and applies only after the save succeeded,
 * so the screen always matches what is stored; it resolves `false` when saving failed and the
 * previous theme stays (D-91).
 */
export function useThemeSetting() {
  const db = useDb();
  const { preference, applyPreference } = useThemePreference();

  const choose = useCallback(
    async (next: ThemePreference): Promise<boolean> => {
      try {
        await saveThemeSetting(db, next);
        applyPreference(next);
        return true;
      } catch (error) {
        if (__DEV__) console.error('The theme setting could not be saved.', error);
        return false;
      }
    },
    [db, applyPreference],
  );

  return { preference, choose };
}
