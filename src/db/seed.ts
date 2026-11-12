import type { TransactionType } from '@/lib/money';

/**
 * Default data written by migration 1 (DATABASE_DESIGN.md §8) and restored by "Reset all data"
 * (§8.2, Phase 7). Frozen: migrations are never edited after release, so this copy does not read
 * `DEFAULT_CATEGORIES`; `seed.test.ts` checks that both still match (FEATURES.md §3).
 */

export type CategorySeed = {
  /** Stable key used to find the default again on reset; never changes once data exists. */
  defaultKey: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  sortOrder: number;
};

export const DEFAULT_CATEGORY_SEED: readonly CategorySeed[] = [
  {
    defaultKey: 'food_groceries',
    name: 'Food & Groceries',
    type: 'expense',
    icon: 'fast-food-outline',
    color: 'cat.orange',
    sortOrder: 1,
  },
  {
    defaultKey: 'transportation',
    name: 'Transportation',
    type: 'expense',
    icon: 'car-outline',
    color: 'cat.blue',
    sortOrder: 2,
  },
  {
    defaultKey: 'shopping',
    name: 'Shopping',
    type: 'expense',
    icon: 'bag-handle-outline',
    color: 'cat.pink',
    sortOrder: 3,
  },
  {
    defaultKey: 'education',
    name: 'Education',
    type: 'expense',
    icon: 'school-outline',
    color: 'cat.indigo',
    sortOrder: 4,
  },
  {
    defaultKey: 'bills_utilities',
    name: 'Bills & Utilities',
    type: 'expense',
    icon: 'receipt-outline',
    color: 'cat.amber',
    sortOrder: 5,
  },
  {
    defaultKey: 'healthcare',
    name: 'Healthcare',
    type: 'expense',
    icon: 'medkit-outline',
    color: 'cat.red',
    sortOrder: 6,
  },
  {
    defaultKey: 'entertainment',
    name: 'Entertainment',
    type: 'expense',
    icon: 'film-outline',
    color: 'cat.purple',
    sortOrder: 7,
  },
  {
    defaultKey: 'personal_care',
    name: 'Personal Care',
    type: 'expense',
    icon: 'sparkles-outline',
    color: 'cat.teal',
    sortOrder: 8,
  },
  {
    defaultKey: 'other_expense',
    name: 'Other Expense',
    type: 'expense',
    icon: 'ellipsis-horizontal-circle-outline',
    color: 'cat.slate',
    sortOrder: 9,
  },
  {
    defaultKey: 'salary',
    name: 'Salary',
    type: 'income',
    icon: 'briefcase-outline',
    color: 'cat.green',
    sortOrder: 10,
  },
  {
    defaultKey: 'freelancing',
    name: 'Freelancing',
    type: 'income',
    icon: 'laptop-outline',
    color: 'cat.cyan',
    sortOrder: 11,
  },
  {
    defaultKey: 'allowance',
    name: 'Allowance',
    type: 'income',
    icon: 'wallet-outline',
    color: 'cat.lime',
    sortOrder: 12,
  },
  {
    defaultKey: 'other_income',
    name: 'Other Income',
    type: 'income',
    icon: 'add-circle-outline',
    color: 'cat.slate',
    sortOrder: 13,
  },
];

/** Settings seeded by migration 1 (DATABASE_DESIGN.md §4.4). */
export const DEFAULT_SETTINGS: readonly { key: string; value: string }[] = [
  { key: 'theme', value: 'system' },
  { key: 'onboarding_complete', value: '0' },
];
