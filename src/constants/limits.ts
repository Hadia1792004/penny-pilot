/**
 * Shared limits, defined once and used by validation and tests (APP_ARCHITECTURE.md §6.1).
 * The database CHECK constraints in migration 1 (Phase 3) must use the same values.
 */

/** Largest transaction or budget amount in paisa: Rs 99,999,999.99 (DATABASE_DESIGN.md §6.1). */
export const MAX_AMOUNT_MINOR = 9_999_999_999;
