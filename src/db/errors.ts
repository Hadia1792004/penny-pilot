import { DbError } from './client';
import { SchemaVersionError } from './migrate';

/**
 * Error → user message mapping, in one place (DATABASE_DESIGN.md §11, APP_ARCHITECTURE.md §7).
 * Users never see raw SQL, stack traces or library messages: known codes get the specified
 * message, anything else the caller's fallback. Details go to the development log only.
 */

/** Shown for an unexpected error when the screen has no more specific message (§7). */
export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Messages for codes the user can act on. Database codes come from `DbError`; the service codes
 * (`NOT_FOUND`, `CATEGORY_NOT_FOUND`, and the same category codes found before writing) come from
 * the feature services, which use the same names so both layers give the same message.
 * `UNIQUE`, `CHECK`, `NOT_NULL`, `INVALID_PARAM`, `INVALID_INPUT` and `UNKNOWN` have no general
 * message: forms show field messages first, so these use the fallback. The category form words
 * `DUPLICATE_CATEGORY_NAME` and `CATEGORY_IN_USE` from the error's details
 * (`src/validation/category.ts`), because their messages name the category or a count.
 */
export const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  CATEGORY_TYPE_MISMATCH: "This category doesn't match the transaction type.",
  CATEGORY_ARCHIVED: 'This category is archived. Choose another one.',
  CATEGORY_TYPE_IMMUTABLE: "A category's type can't be changed.",
  DEFAULT_CATEGORY_NOT_DELETABLE: "Default categories can't be deleted, but you can archive them.",
  BUDGET_CATEGORY_NOT_EXPENSE: 'Budgets can only be set for expense categories.',
  FOREIGN_KEY: 'This category is used by transactions or budgets — archive it instead.',
  CATEGORY_NOT_FOUND: 'This category no longer exists. Choose another one.',
  NOT_FOUND: 'This transaction no longer exists.',
  BUDGET_NOT_FOUND: 'This budget no longer exists.',
  CATEGORY_HAS_BUDGET_HISTORY: 'Has budget history — archive it instead.',
  // A record's global id never changes (D-101); only a bug could hit this, so no specific advice.
  UID_IMMUTABLE: GENERIC_ERROR_MESSAGE,
  // A held record is never released (D-122); only a bug could hit this.
  LOCAL_ONLY_KEPT: GENERIC_ERROR_MESSAGE,
};

/** The stable code of a database or service error, or `null` for anything else. */
export function errorCode(error: unknown): string | null {
  if (error instanceof DbError) return error.code;
  if (error instanceof SchemaVersionError) return 'SCHEMA_TOO_NEW';
  if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return null;
}

/** The message to show the user for `error`; `fallback` when no specific message applies. */
export function userMessage(error: unknown, fallback: string = GENERIC_ERROR_MESSAGE): string {
  const code = errorCode(error);
  return (code !== null && ERROR_MESSAGES[code]) || fallback;
}

/** Logs the technical details in development builds only (never shown to the user). */
export function logError(context: string, error: unknown): void {
  if (!__DEV__) return;
  const detail = error instanceof DbError ? error.detail : undefined;
  console.error(context, { code: errorCode(error), detail }, error);
}
