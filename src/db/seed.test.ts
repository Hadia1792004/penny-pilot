import { DEFAULT_CATEGORIES } from '@/constants/categories';

import { DEFAULT_CATEGORY_SEED, DEFAULT_SETTINGS } from './seed';

describe('default seed data', () => {
  it('still matches the 13 default categories the UI uses (FEATURES.md §3)', () => {
    expect(
      DEFAULT_CATEGORY_SEED.map(({ name, type, icon, color }) => ({ name, type, icon, color })),
    ).toEqual(
      DEFAULT_CATEGORIES.map(({ name, type, icon, color }) => ({ name, type, icon, color })),
    );
  });

  it('has unique snake_case keys and sort order 1 to 13', () => {
    const keys = DEFAULT_CATEGORY_SEED.map((category) => category.defaultKey);

    expect(new Set(keys).size).toBe(13);
    for (const key of keys) expect(key).toMatch(/^[a-z]+(_[a-z]+)*$/);
    expect(DEFAULT_CATEGORY_SEED.map((category) => category.sortOrder)).toEqual(
      Array.from({ length: 13 }, (_, i) => i + 1),
    );
  });

  it('seeds theme = system and onboarding_complete = 0 (DATABASE_DESIGN.md §4.4)', () => {
    expect(DEFAULT_SETTINGS).toEqual([
      { key: 'theme', value: 'system' },
      { key: 'onboarding_complete', value: '0' },
    ]);
  });
});
