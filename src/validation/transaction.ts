import { z } from 'zod';

import { EARLIEST_TRANSACTION_DATE, MAX_AMOUNT_MINOR, NOTE_MAX_LENGTH } from '@/constants/limits';
import { isValidDateKey, todayKey, type DateKey } from '@/lib/dates';
import { parseAmountToMinor, type AmountError } from '@/lib/money';

/**
 * Transaction rules (FR-TXN-01–06, 09, 10; UI_UX_AND_BRANDING.md §5.4). The form schema checks
 * what the user typed and gives the field messages; the input schema is what the service
 * re-checks before any write (APP_ARCHITECTURE.md §6). Rules that need stored data — the
 * category exists, is active and has the same type — are checked by the service.
 */

export const transactionTypeSchema = z.enum(['income', 'expense']);

/** Field messages from UI_UX_AND_BRANDING.md §5.4 (INVALID and the date range are D-59). */
export const AMOUNT_MESSAGES: Record<AmountError, string> = {
  EMPTY: 'Enter an amount.',
  INVALID: 'Enter a valid amount, like 1,250 or 1,250.50.',
  TOO_MANY_DECIMALS: 'Use at most 2 decimal places.',
  ZERO: 'Amount must be more than Rs 0.',
  TOO_LARGE: "Amount can't be more than Rs 99,999,999.99.",
};

export const TRANSACTION_MESSAGES = {
  category: 'Choose a category.',
  futureDate: "Date can't be in the future.",
  dateRange: 'Choose a date from 1 Jan 2000 to today.',
  noteTooLong: `Note can be at most ${NOTE_MAX_LENGTH} characters.`,
} as const;

/** A real `YYYY-MM-DD` date from 2000-01-01 to `today` (FR-TXN-05, D-17). */
function dateSchema(today: DateKey) {
  return z
    .string()
    .refine((value) => isValidDateKey(value) && value >= EARLIEST_TRANSACTION_DATE, {
      message: TRANSACTION_MESSAGES.dateRange,
    })
    .refine((value) => value <= today, { message: TRANSACTION_MESSAGES.futureDate });
}

/** Optional note (FR-TXN-06): trimmed; empty or only spaces is stored as no note (`null`). */
const noteSchema = z
  .string()
  .nullable()
  .transform((value) => {
    const trimmed = value?.trim() ?? '';
    return trimmed === '' ? null : trimmed;
  })
  .refine((value) => value === null || value.length <= NOTE_MAX_LENGTH, {
    message: TRANSACTION_MESSAGES.noteTooLong,
  });

/** What the service accepts: whole paisa, a real date, a trimmed note. */
export function transactionInputSchema(today: DateKey = todayKey()) {
  return z.object({
    type: transactionTypeSchema,
    amountMinor: z.number().int().min(1).max(MAX_AMOUNT_MINOR),
    categoryId: z.number().int().positive(),
    date: dateSchema(today),
    note: noteSchema,
  });
}

export type TransactionInput = z.output<ReturnType<typeof transactionInputSchema>>;

/** What the form holds while the user types (UI_UX_AND_BRANDING.md §5.4). */
export type TransactionFormValues = {
  type: z.infer<typeof transactionTypeSchema>;
  /** As shown in the field, e.g. "1,250.5". */
  amountText: string;
  categoryId: number | null;
  date: DateKey;
  note: string;
};

/** Validates the form and converts it to a `TransactionInput` (amount text → paisa). */
export function transactionFormSchema(today: DateKey = todayKey()) {
  return z
    .object({
      type: transactionTypeSchema,
      amountText: z.string(),
      categoryId: z.number().int().positive().nullable(),
      date: dateSchema(today),
      note: z.string().max(NOTE_MAX_LENGTH, { message: TRANSACTION_MESSAGES.noteTooLong }),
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
      if (values.categoryId === null) {
        context.addIssue({
          code: 'custom',
          path: ['categoryId'],
          message: TRANSACTION_MESSAGES.category,
        });
      }
    })
    .transform((values): TransactionInput => {
      const amount = parseAmountToMinor(values.amountText);
      const trimmed = values.note.trim();
      return {
        type: values.type,
        amountMinor: amount.ok ? amount.minor : 0,
        categoryId: values.categoryId ?? 0,
        date: values.date,
        note: trimmed === '' ? null : trimmed,
      };
    });
}
