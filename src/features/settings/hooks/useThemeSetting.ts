import { useCallback } from 'react';

import { useDeviceSettings } from '@/providers/DatabaseProvider';
import { useThemePreference, type ThemePreference } from '@/theme';

/**
 * The theme choice (FR-SET-01). `choose` saves first and applies only after the save succeeded,
 * so the screen always matches what is stored; it resolves `false` when saving failed and the
 * previous theme stays (D-91). It is a device setting, the same for every profile (D-122).
 */
export function useThemeSetting() {
  const settings = useDeviceSettings();
  const { preference, applyPreference } = useThemePreference();

  const choose = useCallback(
    async (next: ThemePreference): Promise<boolean> => {
      try {
        await settings.saveTheme(next);
        applyPreference(next);
        return true;
      } catch (error) {
        if (__DEV__) console.error('The theme setting could not be saved.', error);
        return false;
      }
    },
    [settings, applyPreference],
  );

  return { preference, choose };
}
