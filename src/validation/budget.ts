import { z } from 'zod';

import { MAX_AMOUNT_MINOR } from '@/constants/limits';
import { isValidMonthKey, type MonthKey } from '@/lib/dates';
import { parseAmountToMinor } from '@/lib/money';

import { AMOUNT_MESSAGES } from './transaction';

/**
 * Budget rules (FR-BUD-01–04, 10; BR-06; UI_UX_AND_BRANDING.md §5.6). The form schema checks
 * what the user typed; the input schemas are what the budget service re-checks before any write
 * (APP_ARCHITECTURE.md §6). Rules that need stored data — the category exists, is an active
 * expense category, has no budget yet when adding — are checked by the service.
 */

export const BUDGET_MESSAGES = {
  /** §5.6 Validation: adding a category budget without choosing one. */
  category: 'Choose a category.',
  /** Never shown: the service always writes the current month (BR-06). */
  notCurrentMonth: 'Budgets can only be changed for the current month.',
} as const;

/** BR-06: budget records are written only for the current month, so history never changes. */
export function budgetMonthSchema(currentMonth: MonthKey) {
  return z.string().refine((value) => isValidMonthKey(value) && value === currentMonth, {
    message: BUDGET_MESSAGES.notCurrentMonth,
  });
}

/** `null` = the overall budget (FR-BUD-01); otherwise an expense category (FR-BUD-02). */
const budgetCategorySchema = z.number().int().positive().nullable();

/** Set or change a budget: whole paisa within the transaction limits (FR-BUD-10). */
export const budgetInputSchema = z.object({
  categoryId: budgetCategorySchema,
  amountMinor: z.number().int().min(1).max(MAX_AMOUNT_MINOR),
});

/** Remove a budget from the current month (FR-BUD-04). */
export const budgetRemoveSchema = z.object({ categoryId: budgetCategorySchema });

export type BudgetInput = z.output<typeof budgetInputSchema>;
export type BudgetRemoveInput = z.output<typeof budgetRemoveSchema>;

/** Which budget the Set Budget sheet edits (§5.6). */
export type BudgetScope = 'overall' | 'category';

/** What the Set Budget sheet holds while the user types (§5.6). */
export type BudgetFormValues = {
  /** `null` for the overall budget, or while no category is chosen yet. */
  categoryId: number | null;
  /** As shown in the field, e.g. "8,000". */
  amountText: string;
};

/**
 * Validates the sheet and converts it to a `BudgetInput` (amount text → paisa). Amount messages
 * are the transaction ones (FR-BUD-10, TC-BUD-12); a category is required only for a category
 * budget, and the overall budget always has none.
 */
export function budgetFormSchema(scope: BudgetScope) {
  return z
    .object({
      categoryId: budgetCategorySchema,
      amountText: z.string(),
    })
    .superRefine((values, context) => {
      const amount = parseAmountToMinor(values.amountText);
      if (!amount.ok) {
        context.addIssue({
          code: 'custom',
          path: ['amountText'],
          message: AMOUNT_MESSAGES[amount.error],
        });
      }
      if (scope === 'category' && values.categoryId === null) {
        context.addIssue({
          code: 'custom',
          path: ['categoryId'],
          message: BUDGET_MESSAGES.category,
        });
      }
    })
    .transform((values): BudgetInput => {
      const amount = parseAmountToMinor(values.amountText);
      return {
        categoryId: scope === 'overall' ? null : values.categoryId,
        amountMinor: amount.ok ? amount.minor : 0,
      };
    });
}
