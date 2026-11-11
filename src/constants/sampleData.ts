/**
 * Hard-coded sample data for the Phase 2 static screens (D-40). Phase 3 replaces it with data
 * read from SQLite through the services; nothing here is saved.
 *
 * Amounts are integer paisa. Dates are fixed display labels, because date handling arrives with
 * the database in Phase 3. Budget statuses are given here; they agree with the threshold formula
 * of DATABASE_DESIGN.md §6.4 (checked by sampleData.test.ts) and are calculated in Phase 5.
 */
import type { BudgetStatus } from '@/components/ui/StatusChip';
import type { TransactionType } from '@/lib/money';

import { DEFAULT_CATEGORIES, type DefaultCategory } from './categories';

export type SampleTransaction = {
  id: string;
  type: TransactionType;
  amountMinor: number;
  categoryName: string;
  note?: string;
  /** Section and row label, e.g. "Today" or "Mon, 9 Nov". */
  dateLabel: string;
  /** In the current Monday–Sunday week (Reports week view). */
  inCurrentWeek: boolean;
};

export type SampleBudget = {
  /** `null` for the overall budget. */
  categoryName: string | null;
  limitMinor: number;
  spentMinor: number;
  status: BudgetStatus;
};

/** Newest first, as on Home and in Transactions. */
export const SAMPLE_TRANSACTIONS: readonly SampleTransaction[] = [
  {
    id: '1',
    type: 'expense',
    amountMinor: 125000,
    categoryName: 'Food & Groceries',
    note: 'Lunch with friends',
    dateLabel: 'Today',
    inCurrentWeek: true,
  },
  {
    id: '2',
    type: 'expense',
    amountMinor: 45000,
    categoryName: 'Transportation',
    dateLabel: 'Today',
    inCurrentWeek: true,
  },
  {
    id: '3',
    type: 'income',
    amountMinor: 5000000,
    categoryName: 'Salary',
    note: 'November salary',
    dateLabel: 'Yesterday',
    inCurrentWeek: true,
  },
  {
    id: '4',
    type: 'expense',
    amountMinor: 320000,
    categoryName: 'Bills & Utilities',
    note: 'Electricity bill',
    dateLabel: 'Yesterday',
    inCurrentWeek: true,
  },
  {
    id: '5',
    type: 'expense',
    amountMinor: 450000,
    categoryName: 'Shopping',
    note: 'Winter shoes',
    dateLabel: 'Mon, 9 Nov',
    inCurrentWeek: true,
  },
  {
    id: '6',
    type: 'expense',
    amountMinor: 150000,
    categoryName: 'Education',
    note: 'Books',
    dateLabel: 'Mon, 9 Nov',
    inCurrentWeek: true,
  },
  {
    id: '7',
    type: 'income',
    amountMinor: 1200000,
    categoryName: 'Freelancing',
    note: 'Logo design',
    dateLabel: 'Sun, 8 Nov',
    inCurrentWeek: false,
  },
  {
    id: '8',
    type: 'expense',
    amountMinor: 85000,
    categoryName: 'Healthcare',
    note: 'Pharmacy',
    dateLabel: 'Sun, 8 Nov',
    inCurrentWeek: false,
  },
];

/** `null` would mean no overall budget is set (Home shows a prompt instead). */
export const SAMPLE_OVERALL_BUDGET: SampleBudget | null = {
  categoryName: null,
  limitMinor: 2000000,
  spentMinor: 1175000,
  status: 'onTrack',
};

/** One of each status, so every status colour and label can be reviewed. */
export const SAMPLE_CATEGORY_BUDGETS: readonly SampleBudget[] = [
  { categoryName: 'Shopping', limitMinor: 400000, spentMinor: 450000, status: 'overBudget' },
  { categoryName: 'Transportation', limitMinor: 45000, spentMinor: 45000, status: 'limitReached' },
  { categoryName: 'Food & Groceries', limitMinor: 150000, spentMinor: 125000, status: 'warning' },
  { categoryName: 'Bills & Utilities', limitMinor: 500000, spentMinor: 320000, status: 'onTrack' },
];

/** Labels of the current sample periods (Reports). */
export const SAMPLE_WEEK_LABEL = '9–15 Nov 2026';

export function sampleCategory(name: string): DefaultCategory {
  const category = DEFAULT_CATEGORIES.find((candidate) => candidate.name === name);
  if (!category) throw new Error(`Unknown sample category: ${name}`);
  return category;
}

export function sampleTransaction(id: string): SampleTransaction | undefined {
  return SAMPLE_TRANSACTIONS.find((transaction) => transaction.id === id);
}

export type Totals = { incomeMinor: number; expenseMinor: number; netMinor: number; count: number };

/** Integer sums of the given sample transactions (DATABASE_DESIGN.md §6.4). */
export function sampleTotals(transactions: readonly SampleTransaction[]): Totals {
  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const transaction of transactions) {
    if (transaction.type === 'income') incomeMinor += transaction.amountMinor;
    else expenseMinor += transaction.amountMinor;
  }
  return {
    incomeMinor,
    expenseMinor,
    netMinor: incomeMinor - expenseMinor,
    count: transactions.length,
  };
}

export type SampleSection = {
  title: string;
  netMinor: number;
  data: SampleTransaction[];
};

/** Transactions grouped by date label, newest first, with the daily net (§5.5). */
export function sampleSections(transactions: readonly SampleTransaction[]): SampleSection[] {
  const sections: SampleSection[] = [];
  for (const transaction of transactions) {
    const last = sections.at(-1);
    if (last && last.title === transaction.dateLabel) last.data.push(transaction);
    else sections.push({ title: transaction.dateLabel, netMinor: 0, data: [transaction] });
  }
  return sections.map((section) => ({ ...section, netMinor: sampleTotals(section.data).netMinor }));
}

export type CategoryShare = {
  categoryName: string;
  amountMinor: number;
  /** One decimal place: round(categoryTotal × 1000 / total) / 10 (DATABASE_DESIGN.md §6.4). */
  percent: number;
};

/** Expense totals per category, largest first (Reports ranked list). */
export function sampleCategoryShares(transactions: readonly SampleTransaction[]): CategoryShare[] {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue;
    totals.set(
      transaction.categoryName,
      (totals.get(transaction.categoryName) ?? 0) + transaction.amountMinor,
    );
  }
  const total = [...totals.values()].reduce((sum, amount) => sum + amount, 0);
  return [...totals.entries()]
    .map(([categoryName, amountMinor]) => ({
      categoryName,
      amountMinor,
      // Display only; never stored or used in money calculations (§6.5).
      percent: total === 0 ? 0 : Math.round((amountMinor * 1000) / total) / 10,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
}

/**
 * Display percentage of a budget used: floor(spent × 100 / limit) (DATABASE_DESIGN.md §6.4).
 * Sample amounts are small, so plain integer arithmetic is exact; Phase 5 uses `mulDiv`.
 */
export function samplePercentUsed({ spentMinor, limitMinor }: SampleBudget): number {
  return Math.floor((spentMinor * 100) / limitMinor);
}

/** Remaining amount of a budget; negative when over budget (§6.4). */
export function sampleRemaining({ spentMinor, limitMinor }: SampleBudget): number {
  return limitMinor - spentMinor;
}

/**
 * True when the category budgets add up to more than the overall budget. Budgets shows an
 * informational notice; saving is still allowed (D-22, TC-BUD-11).
 */
export function sampleIsOverAllocated(
  overall: SampleBudget | null,
  categoryBudgets: readonly SampleBudget[],
): boolean {
  if (!overall) return false;
  const total = categoryBudgets.reduce((sum, budget) => sum + budget.limitMinor, 0);
  return total > overall.limitMinor;
}

/**
 * Route id of a default category, e.g. `/categories/1` for Food & Groceries. Real ids come from
 * SQLite in Phase 3; until then the position in FEATURES.md §3 is used.
 */
export function sampleCategoryId(name: string): string {
  return String(DEFAULT_CATEGORIES.findIndex((category) => category.name === name) + 1);
}

export function sampleCategoryById(id: string): DefaultCategory | undefined {
  return DEFAULT_CATEGORIES[Number(id) - 1];
}
