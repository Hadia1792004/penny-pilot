import {
  CATEGORY_NAME_MAX_LENGTH,
  EARLIEST_TRANSACTION_DATE,
  MAX_AMOUNT_MINOR,
  NOTE_MAX_LENGTH,
} from '@/constants/limits';
import { SCHEMA_V1_SQL } from '@/db/migrations/001_initial';
import { budgetInputSchema, budgetMonthSchema } from '@/validation/budget';
import { categoryCreateSchema } from '@/validation/category';
import { transactionInputSchema } from '@/validation/transaction';

import {
  addCustomCategory,
  categoryId,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/**
 * Validation consistency (APP_ARCHITECTURE.md §6.1): the Zod schema and the real database must
 * accept or reject the same boundary values, and migration 1 must use the shared limits.
 */

// A date far in the future, so the schema's "not after today" rule never applies here: only the
// rules both layers share are compared. "Not in the future" is app-only (DATABASE_DESIGN.md §7).
const FAR_FUTURE_TODAY = '9999-12-31';

let db: NodeDb;
let food: number;

beforeEach(async () => {
  db = await openMigratedDb();
  food = await categoryId(db.client, 'food_groceries');
});

afterEach(() => {
  db.close();
});

type Values = { amountMinor: number; date: string; note: string | null };
const base: Values = { amountMinor: 125050, date: '2026-11-12', note: null };

function schemaAccepts(values: Values): boolean {
  return transactionInputSchema(FAR_FUTURE_TODAY).safeParse({
    type: 'expense',
    categoryId: food,
    ...values,
  }).success;
}

/** The note as the service would store it (trimmed; blank → NULL) is what reaches the database. */
async function databaseAccepts(values: Values): Promise<boolean> {
  try {
    await insertTransaction(db.client, { categoryId: food, ...values });
    return true;
  } catch {
    return false;
  }
}

describe('Zod and SQLite agree', () => {
  it.each([0, 1, MAX_AMOUNT_MINOR, MAX_AMOUNT_MINOR + 1, 12.5, -1])(
    'on the amount %p',
    async (amountMinor) => {
      const values = { ...base, amountMinor };
      expect(await databaseAccepts(values)).toBe(schemaAccepts(values));
    },
  );

  it.each([
    '1999-12-31',
    EARLIEST_TRANSACTION_DATE,
    '2024-02-29',
    '2026-02-30',
    '2026-1-5',
    '12/11/2026',
  ])('on the date %p', async (date) => {
    const values = { ...base, date };
    expect(await databaseAccepts(values)).toBe(schemaAccepts(values));
  });

  it.each([null, 'x'.repeat(NOTE_MAX_LENGTH), 'x'.repeat(NOTE_MAX_LENGTH + 1), 'Lunch'])(
    'on the stored note %p',
    async (note) => {
      const values = { ...base, note };
      expect(await databaseAccepts(values)).toBe(schemaAccepts(values));
    },
  );

  it('the database rejects the raw forms the schema cleans up (empty, untrimmed)', async () => {
    // The schema turns these into NULL / a trimmed note before any write; the database is the
    // final safeguard if something tried to store them unchanged.
    expect(await databaseAccepts({ ...base, note: '' })).toBe(false);
    expect(await databaseAccepts({ ...base, note: ' Lunch' })).toBe(false);
    expect(
      transactionInputSchema().parse({ type: 'expense', categoryId: food, ...base, note: ' Lunch' })
        .note,
    ).toBe('Lunch');
  });
});

describe('Zod and SQLite agree on category names', () => {
  /** The name as the schema would store it (trimmed) is what reaches the database. */
  function schemaName(name: string): string | null {
    const result = categoryCreateSchema.safeParse({
      name,
      type: 'expense',
      icon: 'home-outline',
      color: 'cat.teal',
    });
    return result.success ? result.data.name : null;
  }

  async function databaseAcceptsName(name: string): Promise<boolean> {
    try {
      await addCustomCategory(db.client, name);
      return true;
    } catch {
      return false;
    }
  }

  it.each([
    'x'.repeat(CATEGORY_NAME_MAX_LENGTH),
    'x'.repeat(CATEGORY_NAME_MAX_LENGTH + 1),
    'Gym',
    'Café & Chai',
  ])('on the stored name %p', async (name) => {
    expect(await databaseAcceptsName(name)).toBe(schemaName(name) !== null);
  });

  it('the database rejects the raw forms the schema cleans up (empty, untrimmed)', async () => {
    expect(await databaseAcceptsName('')).toBe(false);
    expect(await databaseAcceptsName(' Gym')).toBe(false);
    expect(schemaName(' Gym ')).toBe('Gym');
    expect(schemaName('   ')).toBeNull();
  });
});

describe('Zod and SQLite agree on budgets', () => {
  async function databaseAcceptsBudget(month: string, amountMinor: number): Promise<boolean> {
    try {
      await insertBudget(db.client, food, month, amountMinor);
      return true;
    } catch {
      return false;
    }
  }

  it.each([0, 1, MAX_AMOUNT_MINOR, MAX_AMOUNT_MINOR + 1, 12.5, -1])(
    'on the amount %p',
    async (amountMinor) => {
      const schema = budgetInputSchema.safeParse({ categoryId: food, amountMinor }).success;
      expect(await databaseAcceptsBudget('2026-11', amountMinor)).toBe(schema);
    },
  );

  // The schema also requires the current month (BR-06); here each month is its own current
  // month, so only the format rule both layers share is compared (DATABASE_DESIGN.md §4.3.1).
  it.each([
    '2026-01',
    '2026-12',
    '2024-02',
    '2026-13',
    '2026-00',
    '2026-1',
    '2026-01-01',
    '2026/01',
  ])('on the month %p', async (month) => {
    const schema = budgetMonthSchema(month).safeParse(month).success;
    expect(await databaseAcceptsBudget(month, 100000)).toBe(schema);
  });
});

describe('migration 1 uses the shared limits (src/constants/limits.ts)', () => {
  it('for the amount, note, category name and earliest date', () => {
    expect(SCHEMA_V1_SQL).toContain(`amount_minor BETWEEN 1 AND ${MAX_AMOUNT_MINOR}`);
    expect(SCHEMA_V1_SQL).toContain(`length(note) BETWEEN 1 AND ${NOTE_MAX_LENGTH}`);
    expect(SCHEMA_V1_SQL).toContain(`length(name) BETWEEN 1 AND ${CATEGORY_NAME_MAX_LENGTH}`);
    expect(SCHEMA_V1_SQL).toContain(`date >= '${EARLIEST_TRANSACTION_DATE}'`);
  });
});
