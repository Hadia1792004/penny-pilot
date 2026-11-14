import { z } from 'zod';

import { CATEGORY_ICONS } from '@/constants/categories';
import { CATEGORY_NAME_MAX_LENGTH } from '@/constants/limits';
import type { TransactionType } from '@/lib/money';
import { CATEGORY_COLOR_TOKENS } from '@/theme';

import { transactionTypeSchema } from './transaction';

/**
 * Category rules (FR-CAT-02–04; UI_UX_AND_BRANDING.md §5.10). The form and the service use the
 * same schemas (APP_ARCHITECTURE.md §6). Rules that need stored data — the name is unique per
 * type, the category is unused before deletion — are checked by the category service; the
 * database constraints are the final safeguard.
 */

/** Field and rule messages from UI_UX_AND_BRANDING.md §5.10 (`notFound` and one use are D-63). */
export const CATEGORY_MESSAGES = {
  nameEmpty: 'Enter a name.',
  nameTooLong: `Name can be at most ${CATEGORY_NAME_MAX_LENGTH} characters.`,
  hasBudgetHistory: 'Has budget history — archive it instead.',
  defaultNotDeletable: "Default categories can't be deleted, but you can archive them.",
  notFound: 'This category no longer exists.',
} as const;

/** "You already have an expense category called 'Food'." — or the archived form (§5.10, D-63). */
export function duplicateCategoryMessage(
  type: TransactionType,
  existingName: string,
  archived: boolean,
): string {
  return archived
    ? `You already have an archived category called '${existingName}'. Restore it instead?`
    : `You already have an ${type} category called '${existingName}'.`;
}

/** "Used by 12 transactions — archive it instead." (§5.10; the singular form is D-63). */
export function categoryInUseMessage(transactionCount: number): string {
  const transactions = transactionCount === 1 ? 'transaction' : 'transactions';
  return `Used by ${transactionCount} ${transactions} — archive it instead.`;
}

/** Name: trimmed, then 1–30 characters (FR-CAT-03). */
const nameSchema = z
  .string()
  .trim()
  .min(1, { message: CATEGORY_MESSAGES.nameEmpty })
  .max(CATEGORY_NAME_MAX_LENGTH, { message: CATEGORY_MESSAGES.nameTooLong });

/** One of the 24 curated icons (D-60); the database stores any text, so the app checks it. */
const iconSchema = z
  .string()
  .refine((value) => (CATEGORY_ICONS as readonly string[]).includes(value));

/** One of the 12 category colour tokens (UI_UX_AND_BRANDING.md §2.1). */
const colorSchema = z
  .string()
  .refine((value) => (CATEGORY_COLOR_TOKENS as readonly string[]).includes(value));

/** A new category (FR-CAT-02). */
export const categoryCreateSchema = z.object({
  name: nameSchema,
  type: transactionTypeSchema,
  icon: iconSchema,
  color: colorSchema,
});

/**
 * An edit (FR-CAT-04): name, icon and colour only. Strict, so an input that tries to change the
 * type is rejected instead of silently ignored (TC-CAT-06).
 */
export const categoryUpdateSchema = z.strictObject({
  name: nameSchema,
  icon: iconSchema,
  color: colorSchema,
});

export type CategoryCreateInput = z.output<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.output<typeof categoryUpdateSchema>;
