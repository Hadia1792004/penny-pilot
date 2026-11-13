/**
 * Shared limits, defined once and used by validation and tests (APP_ARCHITECTURE.md §6.1).
 * The database CHECK constraints in migration 1 (Phase 3) must use the same values.
 */

/** Largest transaction or budget amount in paisa: Rs 99,999,999.99 (DATABASE_DESIGN.md §6.1). */
export const MAX_AMOUNT_MINOR = 9_999_999_999;

/** Longest transaction note (FR-TXN-06, DATABASE_DESIGN.md §4.2). */
export const NOTE_MAX_LENGTH = 200;

/** Longest category name (FR-CAT-03, DATABASE_DESIGN.md §4.1). */
export const CATEGORY_NAME_MAX_LENGTH = 30;

/** Earliest transaction date (D-17, DATABASE_DESIGN.md §7); the latest is the device's today. */
export const EARLIEST_TRANSACTION_DATE = '2000-01-01';
