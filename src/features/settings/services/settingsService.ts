import type { DbClient } from '@/db/client';
import { getSetting, setSetting } from '@/db/repositories/settingsRepository';
import {
  onboardingCompleteSchema,
  themeSchema,
  type SettingKey,
  type ThemeSetting,
} from '@/validation/settings';

const ONBOARDING: SettingKey = 'onboarding_complete';
const THEME: SettingKey = 'theme';

/**
 * True once the user has tapped Get Started (FR-ONB-02). A missing or invalid stored value counts
 * as not complete: the harmless result is that Welcome appears once more (D-58).
 */
export async function isOnboardingComplete(db: DbClient): Promise<boolean> {
  const parsed = onboardingCompleteSchema.safeParse(await getSetting(db, ONBOARDING));
  return parsed.success && parsed.data === '1';
}

/** Records that Welcome has been completed; it is never shown again (FR-ONB-02). */
export async function completeOnboarding(
  db: DbClient,
  now: string = new Date().toISOString(),
): Promise<void> {
  await setSetting(db, ONBOARDING, onboardingCompleteSchema.parse('1'), now);
}

/** The saved theme (FR-SET-01). A missing or invalid stored value counts as System (D-11, D-91). */
export async function getThemeSetting(db: DbClient): Promise<ThemeSetting> {
  const parsed = themeSchema.safeParse(await getSetting(db, THEME));
  return parsed.success ? parsed.data : 'system';
}

/** Saves the theme choice; anything but `system`, `light` or `dark` is rejected. */
export async function saveThemeSetting(
  db: DbClient,
  theme: ThemeSetting,
  now: string = new Date().toISOString(),
): Promise<void> {
  await setSetting(db, THEME, themeSchema.parse(theme), now);
}
