import { DEFAULT_SETTINGS } from '@/db/seed';

import { onboardingCompleteSchema, SETTING_SCHEMAS, themeSchema } from './settings';

/** Setting value schemas (DATABASE_DESIGN.md §4.4). */
describe('settings schemas', () => {
  it('accepts only "0" and "1" for onboarding_complete', () => {
    expect(onboardingCompleteSchema.safeParse('0').success).toBe(true);
    expect(onboardingCompleteSchema.safeParse('1').success).toBe(true);
    for (const value of ['2', 'true', ' 1', '', null, 1]) {
      expect(onboardingCompleteSchema.safeParse(value).success).toBe(false);
    }
  });

  it('accepts only system, light and dark for theme', () => {
    for (const value of ['system', 'light', 'dark']) {
      expect(themeSchema.safeParse(value).success).toBe(true);
    }
    expect(themeSchema.safeParse('Dark').success).toBe(false);
  });

  it('has a schema for every seeded setting, and every seeded value is valid', () => {
    expect(Object.keys(SETTING_SCHEMAS).sort()).toEqual(
      DEFAULT_SETTINGS.map((setting) => setting.key).sort(),
    );
    for (const { key, value } of DEFAULT_SETTINGS) {
      const schema = SETTING_SCHEMAS[key as keyof typeof SETTING_SCHEMAS];
      expect(schema.safeParse(value).success).toBe(true);
    }
  });
});
