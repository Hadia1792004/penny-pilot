import { DEFAULT_CATEGORY_SEED } from '@/db/seed';

import {
  FALLBACK_CATEGORY_COLOR,
  FALLBACK_CATEGORY_ICON,
  toCategoryVisual,
} from './categoryVisual';

describe('toCategoryVisual', () => {
  it('keeps every seeded icon and colour unchanged', () => {
    for (const seed of DEFAULT_CATEGORY_SEED) {
      expect(toCategoryVisual(seed)).toEqual({ icon: seed.icon, color: seed.color });
    }
  });

  it('falls back to a neutral icon and colour for unknown values instead of crashing', () => {
    expect(toCategoryVisual({ icon: 'not-an-icon', color: '#FF0000' })).toEqual({
      icon: FALLBACK_CATEGORY_ICON,
      color: FALLBACK_CATEGORY_COLOR,
    });
    expect(toCategoryVisual({ icon: 'toString', color: 'cat.blue' })).toEqual({
      icon: FALLBACK_CATEGORY_ICON,
      color: 'cat.blue',
    });
  });
});
