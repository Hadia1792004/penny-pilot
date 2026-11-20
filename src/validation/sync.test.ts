import { cloudBudgetSchema, cloudCategorySchema, cloudTransactionSchema } from './sync';

/** Downloaded documents (D-113): the same limits as SQLite and the security rules. */

const times = {
  createdAt: '2026-11-20T10:00:00.000Z',
  updatedAt: '2026-11-20T10:00:00Z',
  deletedAt: null,
  version: 1,
};
const category = {
  name: 'Rent',
  type: 'expense',
  icon: 'home-outline',
  color: 'cat.blue',
  isDefault: false,
  defaultKey: null,
  isArchived: false,
  sortOrder: 20,
  ...times,
};
const transaction = {
  type: 'income',
  amountMinor: 1,
  categoryUid: '626409fb-058c-4d1c-88c9-b81f33ec21e2',
  date: '2000-01-01',
  note: null,
  ...times,
};
const budget = { categoryUid: null, effectiveMonth: '2026-11', amountMinor: null, ...times };

describe('cloudCategorySchema', () => {
  it('accepts a valid category', () => {
    expect(cloudCategorySchema.safeParse(category).success).toBe(true);
  });

  it.each([
    ['31 characters', { name: 'x'.repeat(31) }],
    ['a leading space', { name: ' Rent' }],
    ['an unknown colour', { color: 'cat.black' }],
    ['an icon of the wrong shape', { icon: 'Home Outline' }],
    ['a key without the default flag', { defaultKey: 'salary' }],
    ['a deleted default', { isDefault: true, defaultKey: 'salary', deletedAt: times.createdAt }],
    ['a fractional order', { sortOrder: 1.5 }],
    ['version 0', { version: 0 }],
    ['a time without a zone', { updatedAt: '2026-11-20T10:00:00' }],
  ])('refuses %s', (_case, change) => {
    expect(cloudCategorySchema.safeParse({ ...category, ...change }).success).toBe(false);
  });
});

describe('cloudTransactionSchema', () => {
  it('accepts the limits, a note and a date after today', () => {
    expect(cloudTransactionSchema.safeParse(transaction).success).toBe(true);
    expect(
      cloudTransactionSchema.safeParse({
        ...transaction,
        amountMinor: 9_999_999_999,
        note: 'x'.repeat(200),
        date: '2999-12-31',
      }).success,
    ).toBe(true);
  });

  it.each([
    ['amount 0', { amountMinor: 0 }],
    ['amount over the maximum', { amountMinor: 10_000_000_000 }],
    ['a date before 2000', { date: '1999-12-31' }],
    ['30 February', { date: '2026-02-30' }],
    ['an empty note', { note: '' }],
    ['a category id that is not a UUID', { categoryUid: 'abc' }],
  ])('refuses %s', (_case, change) => {
    expect(cloudTransactionSchema.safeParse({ ...transaction, ...change }).success).toBe(false);
  });
});

describe('cloudBudgetSchema', () => {
  it('accepts an overall removal marker and a category limit', () => {
    expect(cloudBudgetSchema.safeParse(budget).success).toBe(true);
    expect(
      cloudBudgetSchema.safeParse({
        ...budget,
        categoryUid: transaction.categoryUid,
        amountMinor: 1,
      }).success,
    ).toBe(true);
  });

  it.each([
    ['month 13', { effectiveMonth: '2026-13' }],
    ['a month before 2000', { effectiveMonth: '1999-12' }],
    ['amount 0', { amountMinor: 0 }],
  ])('refuses %s', (_case, change) => {
    expect(cloudBudgetSchema.safeParse({ ...budget, ...change }).success).toBe(false);
  });
});
