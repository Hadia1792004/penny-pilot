import { z } from 'zod';

import {
  CATEGORY_NAME_MAX_LENGTH,
  EARLIEST_TRANSACTION_DATE,
  MAX_AMOUNT_MINOR,
  NOTE_MAX_LENGTH,
} from '@/constants/limits';
import { isValidDateKey } from '@/lib/dates';
import { CATEGORY_COLOR_TOKENS } from '@/theme';

/**
 * Documents downloaded from Cloud Firestore (D-112, D-113, DATABASE_DESIGN.md §8.4). The security
 * rules already check every write, but a download is checked again before anything is written to
 * SQLite (CLAUDE.md §8: validate in the service too). A document that fails is skipped, never
 * half-written. Unlike the transaction form, a date after today is accepted: another phone's
 * "today" can be a day ahead of this one's.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const ICON = /^[a-z0-9-]{1,40}$/;

export const uuidSchema = z.string().regex(UUID);
const isoTime = z.string().regex(ISO_TIME);
const amount = z.number().int().min(1).max(MAX_AMOUNT_MINOR);
const trimmed = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => value === value.trim());

/** What every synced document carries besides its data. */
const syncFields = {
  version: z.number().int().min(1),
  createdAt: isoTime,
  updatedAt: isoTime,
  deletedAt: isoTime.nullable(),
};

export const cloudCategorySchema = z
  .object({
    name: trimmed(CATEGORY_NAME_MAX_LENGTH),
    type: z.enum(['income', 'expense']),
    icon: z.string().regex(ICON),
    color: z.enum(CATEGORY_COLOR_TOKENS),
    isDefault: z.boolean(),
    defaultKey: z.string().nullable(),
    isArchived: z.boolean(),
    sortOrder: z.number().int(),
    ...syncFields,
  })
  .refine((doc) => doc.isDefault === (doc.defaultKey !== null))
  .refine((doc) => !(doc.isDefault && doc.deletedAt !== null));

export const cloudTransactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amountMinor: amount,
  categoryUid: uuidSchema,
  date: z.string().refine((value) => isValidDateKey(value) && value >= EARLIEST_TRANSACTION_DATE),
  note: trimmed(NOTE_MAX_LENGTH).nullable(),
  ...syncFields,
});

export const cloudBudgetSchema = z.object({
  categoryUid: uuidSchema.nullable(),
  effectiveMonth: z
    .string()
    .regex(MONTH)
    .refine((value) => value >= '2000-01'),
  amountMinor: amount.nullable(),
  ...syncFields,
});

export type CloudCategoryDoc = z.output<typeof cloudCategorySchema>;
export type CloudTransactionDoc = z.output<typeof cloudTransactionSchema>;
export type CloudBudgetDoc = z.output<typeof cloudBudgetSchema>;
