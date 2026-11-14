import Ionicons from '@expo/vector-icons/Ionicons';

import { CATEGORY_COLOR_TOKENS } from '@/theme';

import {
  CATEGORY_ICONS,
  categoriesOfType,
  categoryIconLabel,
  DEFAULT_CATEGORIES,
} from './categories';

describe('DEFAULT_CATEGORIES (FEATURES.md §3)', () => {
  it('lists the 9 expense and 4 income defaults in order', () => {
    expect(DEFAULT_CATEGORIES.map(({ type, name }) => `${type}: ${name}`)).toEqual([
      'expense: Food & Groceries',
      'expense: Transportation',
      'expense: Shopping',
      'expense: Education',
      'expense: Bills & Utilities',
      'expense: Healthcare',
      'expense: Entertainment',
      'expense: Personal Care',
      'expense: Other Expense',
      'income: Salary',
      'income: Freelancing',
      'income: Allowance',
      'income: Other Income',
    ]);
    expect(categoriesOfType('expense')).toHaveLength(9);
    expect(categoriesOfType('income')).toHaveLength(4);
  });

  it('uses only palette colour tokens', () => {
    for (const category of DEFAULT_CATEGORIES) {
      expect(CATEGORY_COLOR_TOKENS).toContain(category.color);
    }
  });
});

describe('category icons (D-60)', () => {
  it('are the 13 default-category icons in default order, then the 11 added ones', () => {
    expect(CATEGORY_ICONS).toEqual([
      'fast-food-outline',
      'car-outline',
      'bag-handle-outline',
      'school-outline',
      'receipt-outline',
      'medkit-outline',
      'film-outline',
      'sparkles-outline',
      'ellipsis-horizontal-circle-outline',
      'briefcase-outline',
      'laptop-outline',
      'wallet-outline',
      'add-circle-outline',
      'home-outline',
      'restaurant-outline',
      'cart-outline',
      'phone-portrait-outline',
      'shirt-outline',
      'gift-outline',
      'heart-outline',
      'airplane-outline',
      'people-outline',
      'cash-outline',
      'trending-up-outline',
    ]);
  });

  it('has 24 different icons, starting with every default-category icon', () => {
    expect(new Set(CATEGORY_ICONS).size).toBe(24);
    expect(CATEGORY_ICONS.slice(0, DEFAULT_CATEGORIES.length)).toEqual(
      DEFAULT_CATEGORIES.map((category) => category.icon),
    );
  });

  // FEATURES.md §3: "Icon names are checked against the installed @expo/vector-icons version."
  it.each(CATEGORY_ICONS)('%s exists in the installed Ionicons', (icon) => {
    expect(Object.keys(Ionicons.glyphMap)).toContain(icon);
  });
});

describe('categoryIconLabel', () => {
  it('turns icon names into spoken labels', () => {
    expect(categoryIconLabel('fast-food-outline')).toBe('Fast food');
    expect(categoryIconLabel('ellipsis-horizontal-circle-outline')).toBe(
      'Ellipsis horizontal circle',
    );
    expect(categoryIconLabel('car-outline')).toBe('Car');
  });
});
