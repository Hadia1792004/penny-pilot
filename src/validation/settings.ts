import { z } from 'zod';

/**
 * One Zod schema per setting key (DATABASE_DESIGN.md §4.4). Values are stored as text; anything
 * else read from the database is treated as invalid by the service that uses it.
 */

export const onboardingCompleteSchema = z.enum(['0', '1']);

/** Theme choice, selected in Settings (FR-SET-01, D-11). */
export const themeSchema = z.enum(['system', 'light', 'dark']);

export type ThemeSetting = z.infer<typeof themeSchema>;

export const SETTING_SCHEMAS = {
  onboarding_complete: onboardingCompleteSchema,
  theme: themeSchema,
} as const;

export type SettingKey = keyof typeof SETTING_SCHEMAS;
