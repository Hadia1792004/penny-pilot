import type { IconName } from '@/components/ui/Icon';
import type { TransactionType } from '@/lib/money';
import type { CategoryColorToken } from '@/theme';

export type DefaultCategory = {
  name: string;
  type: TransactionType;
  icon: IconName;
  color: CategoryColorToken;
};

/**
 * The 13 default categories, in display order (FEATURES.md §3). They are seeded into the
 * database in Phase 3; until then the static screens use them directly.
 */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { type: 'expense', name: 'Food & Groceries', icon: 'fast-food-outline', color: 'cat.orange' },
  { type: 'expense', name: 'Transportation', icon: 'car-outline', color: 'cat.blue' },
  { type: 'expense', name: 'Shopping', icon: 'bag-handle-outline', color: 'cat.pink' },
  { type: 'expense', name: 'Education', icon: 'school-outline', color: 'cat.indigo' },
  { type: 'expense', name: 'Bills & Utilities', icon: 'receipt-outline', color: 'cat.amber' },
  { type: 'expense', name: 'Healthcare', icon: 'medkit-outline', color: 'cat.red' },
  { type: 'expense', name: 'Entertainment', icon: 'film-outline', color: 'cat.purple' },
  { type: 'expense', name: 'Personal Care', icon: 'sparkles-outline', color: 'cat.teal' },
  {
    type: 'expense',
    name: 'Other Expense',
    icon: 'ellipsis-horizontal-circle-outline',
    color: 'cat.slate',
  },
  { type: 'income', name: 'Salary', icon: 'briefcase-outline', color: 'cat.green' },
  { type: 'income', name: 'Freelancing', icon: 'laptop-outline', color: 'cat.cyan' },
  { type: 'income', name: 'Allowance', icon: 'wallet-outline', color: 'cat.lime' },
  { type: 'income', name: 'Other Income', icon: 'add-circle-outline', color: 'cat.slate' },
];

/** The 11 icons the grid offers after the default-category icons (D-60). */
const ADDED_CATEGORY_ICONS: readonly IconName[] = [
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
];

/**
 * The curated set of 24 category icons (FEATURES.md §2.4, D-60): the 13 default-category icons
 * in default order, then the 11 added ones. The form offers only these, and the category
 * service rejects any other icon.
 */
export const CATEGORY_ICONS: readonly IconName[] = [
  ...DEFAULT_CATEGORIES.map((category) => category.icon),
  ...ADDED_CATEGORY_ICONS,
];

export function categoriesOfType(type: TransactionType): DefaultCategory[] {
  return DEFAULT_CATEGORIES.filter((category) => category.type === type);
}

/** Spoken name of an icon in the icon grid, e.g. `fast-food-outline` → "Fast food". */
export function categoryIconLabel(icon: IconName): string {
  const words = icon.replace(/-outline$/, '').replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
