import type { DbClient } from '@/db/client';
import { getSetting, setSetting } from '@/db/repositories/settingsRepository';
import {
  onboardingCompleteSchema,
  profileNoticeShownSchema,
  themeSchema,
  type SettingKey,
  type ThemeSetting,
} from '@/validation/settings';

const ONBOARDING: SettingKey = 'onboarding_complete';
const THEME: SettingKey = 'theme';
const PROFILE_NOTICE: SettingKey = 'profile_notice_shown';

/**
 * True once the user has left Welcome — by continuing without an account or by signing in
 * (FR-ONB-02, D-121). A missing or invalid stored value counts
 * as not complete: the harmless result is that Welcome appears once more (D-58).
 */
export async function isOnboardingComplete(db: DbClient): Promise<boolean> {
  const parsed = onboardingCompleteSchema.safeParse(await getSetting(db, ONBOARDING));
  return parsed.success && parsed.data === '1';
}

/** Records that Welcome has been left; it is not shown again until the user logs out (D-121). */
export async function completeOnboarding(
  db: DbClient,
  now: string = new Date().toISOString(),
): Promise<void> {
  await setSetting(db, ONBOARDING, onboardingCompleteSchema.parse('1'), now);
}

/**
 * Clears the flag after the user logs out, so the next screen and the next launch show Welcome
 * again (D-121). No other setting and no data is touched.
 */
export async function restartOnboarding(
  db: DbClient,
  now: string = new Date().toISOString(),
): Promise<void> {
  await setSetting(db, ONBOARDING, onboardingCompleteSchema.parse('0'), now);
}

/**
 * Whether Welcome's one-time note about account data was shown (D-122). Missing or invalid counts
 * as not shown: the harmless result is that the note appears once more.
 */
export async function isProfileNoticeShown(db: DbClient): Promise<boolean> {
  const parsed = profileNoticeShownSchema.safeParse(await getSetting(db, PROFILE_NOTICE));
  return parsed.success && parsed.data === '1';
}

export async function markProfileNoticeShown(
  db: DbClient,
  now: string = new Date().toISOString(),
): Promise<void> {
  await setSetting(db, PROFILE_NOTICE, profileNoticeShownSchema.parse('1'), now);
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
